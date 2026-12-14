import "server-only";
import { createHash } from "crypto";
import { prisma } from "./db";

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const TYPES: Record<string, (b: Buffer) => boolean> = {
  "image/png": (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/gif": (b) => b.subarray(0, 4).toString("ascii") === "GIF8",
  "image/webp": (b) => b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP",
};

/** Validates type by content (not just the extension) and stores the image in PostgreSQL. */
export async function saveImage(file: File, opts: { brandId?: string | null; altText?: string | null } = {}) {
  if (!file || file.size === 0) throw new Error("No file selected");
  if (file.size > MAX_IMAGE_BYTES) throw new Error(`"${file.name}" is larger than 4 MB`);
  const buf = Buffer.from(await file.arrayBuffer());
  const mime = Object.keys(TYPES).find((t) => TYPES[t](buf));
  if (!mime) throw new Error(`"${file.name}" is not a PNG, JPEG, GIF or WebP image`);
  const sha256 = createHash("sha256").update(buf).digest("hex");
  const existing = await prisma.mediaAsset.findFirst({ where: { sha256 }, select: { id: true } });
  if (existing) return existing;
  return prisma.mediaAsset.create({
    data: {
      filename: file.name.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "image",
      mimeType: mime, sizeBytes: buf.length, sha256, data: buf, brandId: opts.brandId ?? null, altText: opts.altText ?? null,
    },
    select: { id: true },
  });
}

export async function saveImages(files: File[], opts: { brandId?: string | null } = {}) {
  const ids: string[] = [];
  for (const f of files.filter((f) => f && f.size > 0)) ids.push((await saveImage(f, opts)).id);
  return ids;
}

export function filesFrom(fd: FormData, name: string) {
  return fd.getAll(name).filter((v): v is File => typeof v === "object" && v !== null && "arrayBuffer" in v && (v as File).size > 0);
}
