import { DeleteObjectsCommand, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { NextRequest, NextResponse } from "next/server";

import { getR2 } from "@/lib/interfaces/r2";
import { alreadyExists, storedType } from "@/lib/upload/check";

// Vercel refuses request bodies over ~4.5 MB before our code runs, but the builder accepts
// artwork up to 10 MB. Bigger files are sent here in pieces (multipart form: id, index, file),
// then one JSON call (id, parts, pathname, type) joins them into the final file on R2.
const FILES_DOMAIN = process.env.NEXT_PUBLIC_FILES_DOMAIN;
const BUCKET = process.env.R2_BUCKET_NAME;
const MAX_TOTAL = 10 * 1024 * 1024;
const MAX_PART = 4 * 1024 * 1024;
const MAX_PARTS = 4;
const ID_RE = /^[A-Za-z0-9-]{8,64}$/;
const PATH_RE = /^(designs|labels|ar)\/[A-Za-z0-9-]+\.(png|jpe?g|pdf|glb)$/;
const partKey = (id: string, i: number) => `chunks/${id}/${i}`;

export async function POST(request: NextRequest) {
  try {
    if ((request.headers.get("content-type") ?? "").includes("application/json")) return await complete(request);

    const form = await request.formData();
    const id = String(form.get("id") ?? "");
    const index = Number(form.get("index"));
    const file = form.get("file") as File | null;
    if (!ID_RE.test(id) || !Number.isInteger(index) || index < 0 || index >= MAX_PARTS || !file) {
      return NextResponse.json({ error: "Bad part" }, { status: 400 });
    }
    if (file.size > MAX_PART) return NextResponse.json({ error: "Part too large" }, { status: 400 });

    await getR2().send(
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: partKey(id, index),
        Body: Buffer.from(await file.arrayBuffer()),
        // pieces are publicly reachable until joined: make browsers download, never display them
        ContentType: "application/octet-stream",
        ContentDisposition: "attachment",
      })
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[Chunked upload error]", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}

async function complete(request: NextRequest) {
  const { id, parts, pathname } = (await request.json()) as { id?: string; parts?: number; pathname?: string };
  if (!id || !ID_RE.test(id) || !Number.isInteger(parts) || !parts || parts < 1 || parts > MAX_PARTS || !pathname || !PATH_RE.test(pathname)) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  const r2 = getR2();
  const buffers: Buffer[] = [];
  let total = 0;
  for (let i = 0; i < parts; i++) {
    const obj = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: partKey(id, i) }));
    const buf = Buffer.from(await obj.Body!.transformToByteArray());
    total += buf.length;
    if (total > MAX_TOTAL) return NextResponse.json({ error: "File too large (max 10MB)" }, { status: 400 });
    buffers.push(buf);
  }

  const ext = pathname.split(".").pop() as string;
  const body = Buffer.concat(buffers);
  const type = storedType(ext, body);
  if (!type) {
    return NextResponse.json({ error: "File content doesn't match its type" }, { status: 400 });
  }
  try {
    await r2.send(
      new PutObjectCommand({ Bucket: BUCKET, Key: pathname, Body: body, ContentType: type, IfNoneMatch: "*" })
    );
  } catch (e) {
    if (alreadyExists(e)) return NextResponse.json({ error: "File already exists" }, { status: 409 });
    throw e;
  }
  await r2
    .send(
      new DeleteObjectsCommand({
        Bucket: BUCKET,
        Delete: { Objects: Array.from({ length: parts }, (_, i) => ({ Key: partKey(id, i) })) },
      })
    )
    .catch((e) => console.error("[Chunk cleanup failed]", e));

  return NextResponse.json({ url: `${FILES_DOMAIN}/${pathname}` });
}
