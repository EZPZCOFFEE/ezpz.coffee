import { NextRequest, NextResponse } from "next/server";

// Serves artwork saved with a shared design back to the builder from our own domain.
// The files domain sends no CORS headers, and the builder must read the image's pixels.
const FILES_DOMAIN = process.env.NEXT_PUBLIC_FILES_DOMAIN;
const PATH_RE = /^(designs|labels)\/[A-Za-z0-9-]+\.(png|jpe?g|pdf)$/;
const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", pdf: "application/pdf" };

export async function GET(request: NextRequest) {
  const p = request.nextUrl.searchParams.get("p") ?? "";
  if (!FILES_DOMAIN || !PATH_RE.test(p)) {
    return NextResponse.json({ error: "Bad path" }, { status: 400 });
  }
  const res = await fetch(`${FILES_DOMAIN}/${p}`);
  if (!res.ok || !res.body) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const ext = p.split(".").pop() as string;
  return new NextResponse(res.body, {
    headers: {
      "Content-Type": TYPES[ext],
      // file names are random UUIDs and never change
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      // only the builder reads these; never let one open as a page on our domain
      "Content-Disposition": "attachment",
      "Content-Security-Policy": "sandbox; default-src 'none'",
    },
  });
}
