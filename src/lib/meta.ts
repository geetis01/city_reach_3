import "server-only";
import { getSettings } from "./settings";

/**
 * Optional, officially supported publishing to Facebook PAGES you manage, via Meta's Graph API
 * (POST /{page-id}/feed). Groups are never automated.
 *
 * Configure on the server only:
 *   META_PAGE_TOKENS='{"<pageId>":"<page access token>", ...}'
 *   META_GRAPH_VERSION=v21.0   (optional; use the version your Meta app is set to)
 */
export async function metaStatus(pageId?: string | null) {
  const s = await getSettings();
  if (!s.metaEnabled) return { ready: false, reason: "Meta integration is turned off in Settings." };
  if (!pageId) return { ready: false, reason: "This page has no Meta Page ID." };
  const token = pageToken(pageId);
  if (!token) return { ready: false, reason: "No page access token for this Page ID in META_PAGE_TOKENS." };
  return { ready: true as const };
}

function pageToken(pageId: string): string | null {
  try {
    const map = JSON.parse(process.env.META_PAGE_TOKENS || "{}") as Record<string, string>;
    return map[pageId] || null;
  } catch {
    return null;
  }
}

export async function publishToPage(pageId: string, message: string, link?: string | null, fetchImpl: typeof fetch = fetch) {
  const token = pageToken(pageId);
  if (!token) throw new Error("No page access token configured for this page.");
  const version = process.env.META_GRAPH_VERSION || "v21.0";
  const body = new URLSearchParams({ message, access_token: token });
  if (link) body.set("link", link);
  const r = await fetchImpl(`https://graph.facebook.com/${version}/${encodeURIComponent(pageId)}/feed`, {
    method: "POST", body, signal: AbortSignal.timeout(30_000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.id) throw new Error(`Meta API error: ${j?.error?.message ?? `HTTP ${r.status}`}`);
  const [, postPart] = String(j.id).split("_");
  return { id: String(j.id), url: postPart ? `https://www.facebook.com/${pageId}/posts/${postPart}` : null };
}
