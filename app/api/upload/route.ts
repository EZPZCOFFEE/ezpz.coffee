import { PutObjectCommand } from "@aws-sdk/client-s3";
import { NextRequest, NextResponse } from "next/server";

import { getR2 } from "@/lib/interfaces/r2";
import { alreadyExists, storedType } from "@/lib/upload/check";

const FILES_DOMAIN = process.env.NEXT_PUBLIC_FILES_DOMAIN;
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB for label images
// Only new, randomly named files in the builder's folders. Anything else could overwrite
// existing files or put pages (HTML, scripts) on the files domain.
const PATH_RE = /^(designs|labels|ar)\/[A-Za-z0-9-]{8,64}\.(png|jpe?g|pdf|glb)$/;

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const pathname = formData.get("pathname") as string | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (!pathname || !PATH_RE.test(pathname)) {
      return NextResponse.json({ error: "Bad pathname" }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "File too large (max 10MB)" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const ext = pathname.split(".").pop() as string;
    const type = storedType(ext, buffer);
    if (!type) {
      return NextResponse.json({ error: "File content doesn't match its type" }, { status: 400 });
    }

    try {
      await getR2().send(
        new PutObjectCommand({
          Bucket: process.env.R2_BUCKET_NAME,
          Key: pathname,
          Body: buffer,
          // the type comes from the extension we allow, never from the browser
          ContentType: type,
          // never replace an existing file (a shared design link shows its file name)
          IfNoneMatch: "*",
        })
      );
    } catch (e) {
      if (alreadyExists(e)) return NextResponse.json({ error: "File already exists" }, { status: 409 });
      throw e;
    }

    const url = `${FILES_DOMAIN}/${pathname}`;

    return NextResponse.json({ url });
  } catch (error) {
    console.error("[Upload error]", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
