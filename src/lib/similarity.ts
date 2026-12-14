import { createHash } from "crypto";

export function normalizeContent(text: string): string {
  return text
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function contentHash(text: string): string {
  return createHash("sha256").update(normalizeContent(text)).digest("hex");
}

function shingles(text: string, n = 3): Set<string> {
  const words = normalizeContent(text).split(" ").filter(Boolean);
  const set = new Set<string>();
  if (words.length < n) {
    if (words.length) set.add(words.join(" "));
    return set;
  }
  for (let i = 0; i <= words.length - n; i++) set.add(words.slice(i, i + n).join(" "));
  return set;
}

/** Jaccard similarity of word trigrams, 0..1. */
export function similarity(a: string, b: string): number {
  if (normalizeContent(a) === normalizeContent(b)) return 1;
  const A = shingles(a);
  const B = shingles(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const s of A) if (B.has(s)) inter++;
  return inter / (A.size + B.size - inter);
}

export const SIMILARITY_THRESHOLD = 0.6;
export const SIMILARITY_WINDOW_DAYS = 30;
