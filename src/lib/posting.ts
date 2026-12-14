import "server-only";
import { z } from "zod";
import { prisma } from "./db";
import { getSettings } from "./settings";
import { computeNextEligible } from "./eligibility";
import { buildValues, composeText, renderTemplate } from "./variables";
import { adToText } from "./ad-text";
import { contentHash, similarity, SIMILARITY_THRESHOLD, SIMILARITY_WINDOW_DAYS } from "./similarity";
import { logActivity, ACTIONS } from "./activity";
import { DOWN_AND_DIRTY_WHERE, eligibleTodayWhere } from "./opportunity-query";
import type { PostStatus, Prisma } from "@/generated/prisma/client";
import { POST_STATUS } from "./labels";

export const QueueSetup = z.object({
  name: z.string().trim().max(200).optional(),
  postId: z.string().optional().transform((v) => v || null),
  serviceAdId: z.string().optional().transform((v) => v || null),
  campaignId: z.string().optional().transform((v) => v || null),
  stateIds: z.array(z.string()).default([]),
  cityIds: z.array(z.string()).default([]),
  nicheIds: z.array(z.string()).default([]),
  type: z.enum(["", "GROUP", "PAGE"]).default(""),
  downDirty: z.boolean().default(false),
  favorites: z.boolean().default(false),
  promoApproved: z.boolean().default(false),
  eligibleToday: z.boolean().default(false),
  joinedOnly: z.boolean().default(false),
  campaignOnly: z.boolean().default(false),
  opportunityIds: z.array(z.string()).default([]),
});
export type QueueSetupT = z.infer<typeof QueueSetup>;

/** Which opportunities a setup selects. Archived records are never included. */
export async function queueTargetsWhere(s: QueueSetupT): Promise<Prisma.OpportunityWhereInput> {
  const settings = await getSettings();
  const and: Prisma.OpportunityWhereInput[] = [{ status: "ACTIVE" }];
  if (s.opportunityIds.length) and.push({ id: { in: s.opportunityIds } });
  // Specific cities win; otherwise whole states (including statewide records with no city).
  if (s.cityIds.length) and.push({ cityId: { in: s.cityIds } });
  else if (s.stateIds.length) and.push({ stateId: { in: s.stateIds } });
  if (s.type) and.push({ type: s.type });
  if (s.nicheIds.length) and.push({ niches: { some: { nicheId: { in: s.nicheIds } } } });
  if (s.downDirty) and.push(DOWN_AND_DIRTY_WHERE);
  if (s.favorites) and.push({ isFavorite: true });
  if (s.promoApproved) and.push({ businessPromotions: "YES" });
  if (s.joinedOnly) and.push({ membershipStatus: "JOINED" });
  if (s.eligibleToday) and.push(eligibleTodayWhere(settings.timeZone));
  if (s.campaignOnly && s.campaignId) and.push({ campaigns: { some: { campaignId: s.campaignId } } });
  return { AND: and };
}

export async function sourceText(postId: string | null, serviceAdId: string | null) {
  if (postId) {
    const p = await prisma.post.findUnique({ where: { id: postId } });
    if (!p) throw new Error("Selected post no longer exists");
    return { text: composeText(p.body, p.callToAction ?? "", p.websiteUrl ?? "", p.hashtags ?? ""), title: p.title, brandId: p.brandId, post: p };
  }
  if (serviceAdId) {
    const a = await prisma.serviceAd.findUnique({ where: { id: serviceAdId } });
    if (!a) throw new Error("Selected advertisement no longer exists");
    return { text: adToText(a), title: a.name, brandId: a.brandId, post: null };
  }
  throw new Error("Choose a saved post or an advertisement");
}

export async function createQueue(setup: QueueSetupT) {
  const src = await sourceText(setup.postId, setup.serviceAdId);
  if (!src.text.trim()) throw new Error("The selected post or advertisement has no text yet.");
  const campaign = setup.campaignId ? await prisma.campaign.findUnique({ where: { id: setup.campaignId } }) : null;
  const brandId = campaign?.brandId ?? src.brandId;
  const brand = brandId ? await prisma.brand.findUnique({ where: { id: brandId } }) : null;
  const opps = await prisma.opportunity.findMany({
    where: await queueTargetsWhere(setup),
    include: { city: true, state: true, county: true, niches: { select: { niche: { select: { name: true } } }, take: 1 } },
    orderBy: [{ state: { name: "asc" } }, { city: { name: "asc" } }, { name: "asc" }],
    take: 2000,
  });
  if (!opps.length) throw new Error("No active opportunities match this selection.");
  const tz = (await getSettings()).timeZone;
  const name = setup.name || `${src.title} · ${new Intl.DateTimeFormat("en-US", { timeZone: tz, dateStyle: "medium" }).format(new Date())}`;
  const queue = await prisma.postingQueue.create({
    data: {
      name, postId: setup.postId, serviceAdId: setup.serviceAdId, campaignId: setup.campaignId,
      items: {
        create: opps.map((o, position) => ({
          opportunityId: o.id, position,
          renderedContent: renderTemplate(src.text, buildValues({ city: o.city, state: o.state, county: o.county, niche: o.niches[0]?.niche ?? null, campaign, brand, post: src.post })).text,
        })),
      },
    },
  });
  await logActivity(ACTIONS.POSTING, "queue", queue.id, `Created posting queue "${name}" with ${opps.length} opportunities`);
  return queue;
}

export type MarkInput = { status: PostStatus; facebookPostUrl?: string | null; notes?: string | null; method?: "MANUAL" | "META_API" };

/**
 * Records a posting outcome. Only "POSTED" counts as published and updates the opportunity's
 * last-posted date, total posts and next eligible date. Opening Facebook or copying never calls this.
 */
export async function markQueueItem(itemId: string, input: MarkInput) {
  const s = await getSettings();
  const item = await prisma.postingQueueItem.findUnique({
    where: { id: itemId },
    include: { queue: { include: { campaign: true, post: true, serviceAd: true } }, opportunity: { include: { city: true, state: true } } },
  });
  if (!item) throw new Error("Queue item not found");
  if (item.status === "POSTED" && input.status === "POSTED") throw new Error("This opportunity is already marked as posted in this queue.");
  const now = new Date();
  const o = item.opportunity;
  const brandId = item.queue.campaign?.brandId ?? item.queue.post?.brandId ?? item.queue.serviceAd?.brandId ?? null;
  const result = await prisma.$transaction(async (tx) => {
    const h = await tx.postingHistory.create({
      data: {
        occurredAt: now, brandId, campaignId: item.queue.campaignId, postId: item.queue.postId, opportunityId: o.id,
        opportunityName: o.name, cityName: o.city?.name ?? null, stateName: o.state.name,
        content: item.renderedContent, contentHash: contentHash(item.renderedContent),
        method: input.method ?? "MANUAL", status: input.status,
        facebookPostUrl: input.facebookPostUrl?.trim() || null, notes: input.notes?.trim() || null,
      },
    });
    await tx.postingQueueItem.update({ where: { id: item.id }, data: { status: input.status, historyId: h.id } });
    if (input.status === "POSTED") {
      await tx.opportunity.update({
        where: { id: o.id },
        data: {
          lastPostedAt: now, totalPosts: { increment: 1 },
          nextEligibleAt: computeNextEligible({ lastPostedAt: now, minDaysBetweenPosts: o.minDaysBetweenPosts, allowedPostingDays: o.allowedPostingDays }, s.timeZone, s.defaultPostingIntervalDays),
        },
      });
    }
    await logActivity(ACTIONS.POSTING, "opportunity", o.id, `${POST_STATUS[input.status].label}: "${o.name}"${input.method === "META_API" ? " via Meta API" : ""}`, { queueId: item.queueId, historyId: h.id }, tx);
    return h;
  });
  return result;
}

/** Change the status of an existing history record (e.g. a post that was pending approval was approved). */
export async function updateHistoryStatus(historyId: string, status: PostStatus, note?: string) {
  const s = await getSettings();
  const h = await prisma.postingHistory.findUnique({ where: { id: historyId } });
  if (!h) throw new Error("History record not found");
  if (h.status === status) return h;
  const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
  const notes = [h.notes, `${stamp}: ${POST_STATUS[h.status].label} → ${POST_STATUS[status].label}${note ? ` — ${note}` : ""}`].filter(Boolean).join("\n");
  return prisma.$transaction(async (tx) => {
    const updated = await tx.postingHistory.update({ where: { id: historyId }, data: { status, notes } });
    if (h.opportunityId && (status === "POSTED" || h.status === "POSTED")) {
      const o = await tx.opportunity.findUnique({ where: { id: h.opportunityId } });
      if (o) {
        const last = await tx.postingHistory.findFirst({ where: { opportunityId: o.id, status: "POSTED" }, orderBy: { occurredAt: "desc" } });
        const total = await tx.postingHistory.count({ where: { opportunityId: o.id, status: "POSTED" } });
        const lastPostedAt = last?.occurredAt ?? null;
        await tx.opportunity.update({
          where: { id: o.id },
          data: { lastPostedAt, totalPosts: total, nextEligibleAt: computeNextEligible({ ...o, lastPostedAt }, s.timeZone, s.defaultPostingIntervalDays) },
        });
      }
    }
    await tx.postingQueueItem.updateMany({ where: { historyId }, data: { status } });
    await logActivity(ACTIONS.POSTING, "history", historyId, `History status changed for "${h.opportunityName}": ${POST_STATUS[h.status].label} → ${POST_STATUS[status].label}`, undefined, tx);
    return updated;
  });
}

/** Recent same-or-similar content already sent to this opportunity. */
export async function similarRecent(opportunityId: string, content: string, excludeHistoryId?: string | null) {
  const since = new Date(Date.now() - SIMILARITY_WINDOW_DAYS * 86400_000);
  const recent = await prisma.postingHistory.findMany({
    where: { opportunityId, occurredAt: { gte: since }, status: { in: ["POSTED", "PENDING_APPROVAL"] }, ...(excludeHistoryId ? { NOT: { id: excludeHistoryId } } : {}) },
    orderBy: { occurredAt: "desc" }, take: 20,
  });
  const hash = contentHash(content);
  return recent
    .map((h) => ({ id: h.id, occurredAt: h.occurredAt, status: h.status, score: h.contentHash === hash ? 1 : similarity(h.content, content) }))
    .filter((x) => x.score >= SIMILARITY_THRESHOLD);
}
