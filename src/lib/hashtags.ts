/** Deterministic hashtag suggestions that need no AI: built from place and brand names only. */
export function basicHashtags(parts: (string | null | undefined)[]) {
  const tags = new Set<string>();
  for (const p of parts) {
    if (!p) continue;
    const t = p.replace(/[^\p{L}\p{N} ]/gu, "").split(/\s+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join("");
    if (t.length > 1 && t.length < 40) tags.add("#" + t);
  }
  return [...tags];
}
