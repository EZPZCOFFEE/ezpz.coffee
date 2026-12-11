import "server-only";

// Shared rules for files customers upload to R2 (served publicly at files.ezpz.coffee).

export const TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  pdf: "application/pdf",
  glb: "model/gltf-binary",
};

/** What the file really is, from its first bytes (null = none of the types we accept). */
function sniff(buf: Buffer): keyof typeof TYPES | null {
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.subarray(0, 4).toString("latin1") === "glTF") return "glb";
  // the PDF spec lets the header sit anywhere in the first 1 KB
  if (buf.subarray(0, 1024).includes("%PDF-")) return "pdf";
  return null;
}

/** The Content-Type to store, or null to refuse the upload. The bytes must really be the kind of
 *  file the name says, so the files domain can't host other files (programs, web pages) under a
 *  .png/.pdf name. PNG and JPG are interchangeable: customers often rename one to the other. */
export function storedType(ext: string, buf: Buffer): string | null {
  const real = sniff(buf);
  if (!real) return null;
  const image = (t: string) => t === "png" || t === "jpg" || t === "jpeg";
  if (real === ext || (image(real) && image(ext))) return TYPES[real];
  return null;
}

/** R2 refuses the write (HTTP 412) when the key already exists, because we send If-None-Match: *. */
export const alreadyExists = (e: unknown) =>
  (e as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode === 412 ||
  (e as { name?: string })?.name === "PreconditionFailed";
