import "server-only";
import { getSettings } from "./settings";

/**
 * Optional AI writing assistant. The app works fully without it.
 * Credentials come only from server-side environment variables:
 *   AI_API_KEY (or ANTHROPIC_API_KEY / OPENAI_API_KEY), optional AI_MODEL, optional OPENAI_BASE_URL.
 */

export const AI_TASKS = {
  write: "Write a promotional Facebook post from the notes provided.",
  rewrite: "Rewrite the post with fresh wording while keeping the same facts and meaning.",
  shorter: "Produce a noticeably shorter version of the post.",
  longer: "Produce a somewhat longer version of the post by expanding on points already in it. Do not add new facts.",
  localize: "Adapt the post for the named local community (city/state) in a natural way.",
  grammar: "Correct spelling, grammar and punctuation only. Change nothing else.",
  headline: "Write 5 short headline options for this post, one per line.",
  cta: "Write 5 call-to-action lines for this post, one per line.",
  variations: "Write 3 natural variations of this post for different audiences. Separate variations with a line containing only ---.",
  hashtags: "Suggest 5 to 8 relevant hashtags on one line, separated by spaces.",
} as const;
export type AiTask = keyof typeof AI_TASKS;

const SYSTEM = [
  "You help a small-business owner write Facebook posts for local community groups and pages.",
  "Rules you must follow:",
  "- Never invent facts, prices, guarantees, testimonials, statistics, awards, or product capabilities. Use only facts present in the input.",
  "- Keep any {{variable}} placeholders exactly as written.",
  "- Write in a friendly, natural, non-spammy tone that respects community group norms. No ALL CAPS shouting, no excessive emoji.",
  "- Return only the requested text, with no preamble or explanation.",
].join("\n");

export type AiConfig = { provider: "anthropic" | "openai"; apiKey: string; model: string; baseUrl?: string };

export async function getAiConfig(): Promise<{ config?: AiConfig; reason?: string }> {
  const s = await getSettings();
  if (!s.aiEnabled) return { reason: "AI assistance is turned off in Settings." };
  const provider = (process.env.AI_PROVIDER as "anthropic" | "openai") || s.aiProvider;
  const apiKey = process.env.AI_API_KEY || (provider === "anthropic" ? process.env.ANTHROPIC_API_KEY : process.env.OPENAI_API_KEY);
  if (!apiKey) return { reason: "No AI API key is set on the server (AI_API_KEY)." };
  const model = process.env.AI_MODEL || s.aiModel || (provider === "anthropic" ? "claude-sonnet-5-5" : "");
  if (!model) return { reason: "Set an AI model in Settings or the AI_MODEL environment variable." };
  return { config: { provider, apiKey, model, baseUrl: process.env.OPENAI_BASE_URL } };
}

export function buildPrompt(task: AiTask, text: string, ctx: { city?: string; state?: string; audience?: string; brand?: string }) {
  const lines = [`Task: ${AI_TASKS[task]}`];
  if (ctx.brand) lines.push(`Brand: ${ctx.brand}`);
  if (ctx.city || ctx.state) lines.push(`Community: ${[ctx.city, ctx.state].filter(Boolean).join(", ")}`);
  if (ctx.audience) lines.push(`Audience: ${ctx.audience}`);
  lines.push("", "Input:", text);
  return lines.join("\n");
}

export async function runAi(config: AiConfig, prompt: string, fetchImpl: typeof fetch = fetch): Promise<string> {
  const signal = AbortSignal.timeout(45_000);
  if (config.provider === "anthropic") {
    const r = await fetchImpl("https://api.anthropic.com/v1/messages", {
      method: "POST", signal,
      headers: { "content-type": "application/json", "x-api-key": config.apiKey, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: config.model, max_tokens: 1200, system: SYSTEM, messages: [{ role: "user", content: prompt }] }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`AI provider error (${r.status}): ${j?.error?.message ?? "request failed"}`);
    return (j.content ?? []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("").trim();
  }
  const base = (config.baseUrl || "https://api.openai.com/v1").replace(/\/$/, "");
  const r = await fetchImpl(`${base}/chat/completions`, {
    method: "POST", signal,
    headers: { "content-type": "application/json", authorization: `Bearer ${config.apiKey}` },
    body: JSON.stringify({ model: config.model, messages: [{ role: "system", content: SYSTEM }, { role: "user", content: prompt }] }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`AI provider error (${r.status}): ${j?.error?.message ?? "request failed"}`);
  return String(j.choices?.[0]?.message?.content ?? "").trim();
}

