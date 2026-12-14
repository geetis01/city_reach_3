/**
 * Facebook URL normalization used for duplicate detection.
 * Equivalent variations (http/https, www./m./mbasic./web./touch., fb.com, query strings,
 * fragments, trailing slashes, sub-pages such as /about or /posts/123) map to one key.
 */

const FB_HOSTS = new Set([
  "facebook.com",
  "www.facebook.com",
  "m.facebook.com",
  "mbasic.facebook.com",
  "web.facebook.com",
  "touch.facebook.com",
  "business.facebook.com",
  "fb.com",
  "www.fb.com",
  "fb.me",
]);

export class FacebookUrlError extends Error {}

export function isFacebookUrl(input: string): boolean {
  try {
    normalizeFacebookUrl(input);
    return true;
  } catch {
    return false;
  }
}

export function normalizeFacebookUrl(input: string): string {
  let raw = (input ?? "").trim();
  if (!raw) throw new FacebookUrlError("URL is required");
  if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new FacebookUrlError("Not a valid URL");
  }
  const host = u.hostname.toLowerCase();
  if (!FB_HOSTS.has(host)) throw new FacebookUrlError("URL must be a facebook.com address");

  const parts = u.pathname.split("/").filter(Boolean).map((p) => decodeURIComponent(p));
  if (parts.length === 0) throw new FacebookUrlError("URL does not point to a group or page");

  const first = parts[0].toLowerCase();

  // profile.php?id=123 (page/profile with numeric id)
  if (first === "profile.php") {
    const id = u.searchParams.get("id");
    if (!id || !/^\d+$/.test(id)) throw new FacebookUrlError("profile.php URL is missing its id");
    return `facebook.com/profile.php?id=${id}`;
  }

  if (first === "groups") {
    const slug = parts[1];
    if (!slug) throw new FacebookUrlError("Group URL is missing the group id or name");
    return `facebook.com/groups/${slug.toLowerCase()}`;
  }

  // /pages/Some-Name/123456 (legacy page format) → numeric id is the identity
  if (first === "pages") {
    const id = parts.find((p) => /^\d{5,}$/.test(p));
    if (id) return `facebook.com/pages/${id}`;
    if (parts[1]) return `facebook.com/pages/${parts[1].toLowerCase()}`;
    throw new FacebookUrlError("Page URL is incomplete");
  }

  // /p/Name-123456 (newer page format)
  if (first === "p" && parts[1]) {
    const m = parts[1].match(/(\d{5,})$/);
    return m ? `facebook.com/p/${m[1]}` : `facebook.com/p/${parts[1].toLowerCase()}`;
  }

  const reserved = new Set(["search", "login", "home.php", "watch", "marketplace", "events", "share", "sharer", "dialog"]);
  if (reserved.has(first)) throw new FacebookUrlError("URL does not point to a group or page");

  // Vanity page/profile name. Facebook vanity names are case-insensitive and ignore dots.
  // Any deeper path (/about, /photos, /posts/123 …) is a sub-page of the same identity.
  const vanity = first.replace(/\./g, "");
  return `facebook.com/${vanity}`;
}

/** Canonical https URL for opening in a browser. */
export function canonicalFacebookUrl(input: string): string {
  return "https://www." + normalizeFacebookUrl(input);
}

export function facebookSearchUrl(kind: "groups" | "pages" | "top", query: string) {
  const q = encodeURIComponent(query.trim());
  if (kind === "top") return `https://www.facebook.com/search/top/?q=${q}`;
  return `https://www.facebook.com/search/${kind}/?q=${q}`;
}

/** Generic http(s) URL check for website fields. */
export function isHttpUrl(v: string) {
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}
