"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action";
import { logActivity, ACTIONS } from "@/lib/activity";
import { filesFrom, saveImages } from "@/lib/media";
import { isHttpUrl } from "@/lib/url";
import { AI_TASKS, buildPrompt, getAiConfig, runAi, type AiTask } from "@/lib/ai";
import { rateLimit } from "@/lib/ratelimit";

const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
const urlOpt = opt(1000).refine((v) => !v || isHttpUrl(v), "Links must start with http:// or https://");
const PostInput = z.object({
  title: z.string().trim().min(1, "Post title is required").max(200),
  body: z.string().max(63206, "Facebook posts are limited to 63,206 characters"),
  websiteUrl: urlOpt,
  callToAction: opt(300),
  videoUrl: urlOpt,
  hashtags: opt(1000),
  brandId: opt(50),
  campaignId: opt(50),
});

export async function savePostAction(id: string | null, _: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireOwner();
  const p = PostInput.safeParse(Object.fromEntries(fd.entries()));
  if (!p.success) return fail(p.error.issues.map((i) => i.message).join("; "));
  const isTemplate = fd.get("isTemplate") === "on";
  const isDraft = fd.get("intent") === "draft";
  if (!isDraft && !p.data.body.trim()) return fail("Write the post text before saving (or save as draft).");
  try {
    const newIds = await saveImages(filesFrom(fd, "images"), { brandId: p.data.brandId });
    const keep = fd.getAll("imageIds").map(String).filter(Boolean);
    const imageIds = [...new Set([...keep, ...newIds])];
    const post = await prisma.$transaction(async (tx) => {
      const post = id
        ? await tx.post.update({ where: { id }, data: { ...p.data, isTemplate, isDraft } })
        : await tx.post.create({ data: { ...p.data, isTemplate, isDraft } });
      await tx.postImage.deleteMany({ where: { postId: post.id } });
      if (imageIds.length) await tx.postImage.createMany({ data: imageIds.map((assetId, position) => ({ postId: post.id, assetId, position })) });
      if (p.data.campaignId && isTemplate) {
        await tx.campaignTemplate.upsert({
          where: { campaignId_postId: { campaignId: p.data.campaignId, postId: post.id } },
          update: {}, create: { campaignId: p.data.campaignId, postId: post.id },
        });
      }
      return post;
    });
    await logActivity(ACTIONS.CONTENT_CHANGED, "post", post.id, `${id ? "Updated" : "Created"} ${isTemplate ? "template" : "post"} "${post.title}"${isDraft ? " (draft)" : ""}`);
    revalidatePath("/post-builder", "layout");
    return ok(isDraft ? "Draft saved" : "Post saved", { id: post.id });
  } catch (e) {
    return fail((e as Error).message);
  }
}

export async function duplicatePostAction(id: string): Promise<ActionResult> {
  await requireOwner();
  const p = await prisma.post.findUnique({ where: { id }, include: { images: true } });
  if (!p) return fail("Post not found");
  const copy = await prisma.post.create({
    data: {
      title: `${p.title} (copy)`, body: p.body, isTemplate: p.isTemplate, websiteUrl: p.websiteUrl, callToAction: p.callToAction,
      videoUrl: p.videoUrl, hashtags: p.hashtags, brandId: p.brandId, campaignId: p.campaignId, isDraft: true,
      images: { create: p.images.map((i) => ({ assetId: i.assetId, position: i.position })) },
    },
  });
  await logActivity(ACTIONS.CONTENT_CHANGED, "post", copy.id, `Duplicated "${p.title}"`);
  revalidatePath("/post-builder", "layout");
  return ok("Duplicated", { id: copy.id });
}

export async function archivePostAction(id: string, archive: boolean): Promise<ActionResult> {
  await requireOwner();
  const p = await prisma.post.update({ where: { id }, data: { status: archive ? "ARCHIVED" : "ACTIVE" } });
  await logActivity(ACTIONS.CONTENT_CHANGED, "post", id, `${archive ? "Archived" : "Restored"} "${p.title}"`);
  revalidatePath("/post-builder", "layout");
  return ok(archive ? "Archived" : "Restored");
}

export async function aiAssistAction(task: string, text: string, ctx: { city?: string; state?: string; audience?: string; brand?: string }): Promise<ActionResult> {
  const me = await requireOwner();
  // The AI key in the server settings is the site owner's, so AI help is admin-only.
  if (!me.isAdmin) return fail("AI writing help is not available for member accounts yet.");
  if (!(task in AI_TASKS)) return fail("Unknown AI task");
  if (!text.trim()) return fail("Enter some text or notes first.");
  if (text.length > 20000) return fail("Text is too long for AI assistance.");
  const { config, reason } = await getAiConfig();
  if (!config) return fail(reason ?? "AI is not configured");
  if (!(await rateLimit(`ai:${me.id}`, 30, 600))) return fail("AI limit reached (30 requests per 10 minutes). Try again shortly.");
  try {
    const out = await runAi(config, buildPrompt(task as AiTask, text, ctx));
    return ok("Done", { data: out });
  } catch (e) {
    return fail((e as Error).message);
  }
}
