import "server-only";
import { z } from "zod";
import { prisma } from "./db";
import { normalizeFacebookUrl, FacebookUrlError } from "./url";
import { computeNextEligible } from "./eligibility";
import { getSettings } from "./settings";
import { logActivity, ACTIONS, type ActivityWriter } from "./activity";
import type { Opportunity, Prisma } from "@/generated/prisma/client";
import { APPROVAL, MEMBERSHIP } from "./labels";

const approval = z.enum(["NO_APPROVAL", "APPROVAL_REQUIRED", "NOT_CHECKED", "NOT_APPLICABLE"]);
const membership = z.enum(["NOT_JOINED", "JOINED", "REQUEST_PENDING", "REQUEST_DECLINED", "NOT_APPLICABLE", "NOT_CHECKED"]);
const tri = z.enum(["YES", "NO", "UNKNOWN"]);
const optStr = (max: number) =>
  z.string().trim().max(max).optional().transform((v) => (v ? v : null));
const optInt = z
  .union([z.string(), z.number()])
  .optional()
  .transform((v, ctx) => {
    if (v === undefined || v === "") return null;
    const n = Number(String(v).replace(/[,\s]/g, ""));
    if (!Number.isInteger(n) || n < 0) {
      ctx.addIssue({ code: "custom", message: "must be a whole number of 0 or more" });
      return z.NEVER;
    }
    return n;
  });
const optDate = z
  .string()
  .optional()
  .transform((v, ctx) => {
    if (!v) return null;
    const d = new Date(v.length === 10 ? v + "T12:00:00Z" : v);
    if (isNaN(d.getTime())) {
      ctx.addIssue({ code: "custom", message: "is not a valid date" });
      return z.NEVER;
    }
    return d;
  });

export const OpportunityInput = z.object({
  name: z.string().trim().min(1, "Name is required").max(300),
  url: z.string().trim().min(1, "Facebook URL is required").max(1000),
  type: z.enum(["GROUP", "PAGE"]),
  stateId: z.string().min(1, "State is required"),
  cityId: optStr(50),
  countyId: optStr(50),
  categoryId: optStr(50),
  memberCount: optInt,
  membershipStatus: membership.default("NOT_CHECKED"),
  joinApproval: approval.default("NOT_CHECKED"),
  postApproval: approval.default("NOT_CHECKED"),
  businessPromotions: tri.default("UNKNOWN"),
  affiliatePromotions: tri.default("UNKNOWN"),
  externalLinks: tri.default("UNKNOWN"),
  imagePosts: tri.default("UNKNOWN"),
  videoPosts: tri.default("UNKNOWN"),
  allowedPostingDays: z.array(z.coerce.number().int().min(0).max(6)).default([]),
  minDaysBetweenPosts: optInt,
  postingFrequencyNote: optStr(500),
  groupRules: optStr(20000),
  lastVerifiedAt: optDate,
  metaPageId: optStr(64).refine((v) => !v || /^\d+$/.test(v), "Meta Page ID must be numeric"),
  isFavorite: z.boolean().default(false),
  notes: optStr(20000),
  nicheIds: z.array(z.string().min(1).max(50)).max(50).default([]),
});
export type OpportunityInputT = z.infer<typeof OpportunityInput>;

export function formToOpportunityInput(fd: FormData) {
  const o: Record<string, unknown> = {};
  for (const k of Object.keys(OpportunityInput.shape)) {
    if (k === "allowedPostingDays" || k === "nicheIds") o[k] = fd.getAll(k).map(String).filter(Boolean);
    else if (k === "isFavorite") o[k] = fd.get(k) === "on" || fd.get(k) === "true";
    else {
      const v = fd.get(k);
      if (v !== null) o[k] = String(v);
    }
  }
  return OpportunityInput.safeParse(o);
}

export function zodMessage(e: z.ZodError) {
  return e.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ");
}

export class DuplicateError extends Error {
  constructor(public existing: { id: string; name: string; status: string }) {
    super(`This Facebook URL is already saved as "${existing.name}"${existing.status === "ARCHIVED" ? " (archived)" : ""}.`);
  }
}

export async function findDuplicate(url: string, excludeId?: string) {
  const normalizedUrl = normalizeFacebookUrl(url);
  const existing = await prisma.opportunity.findFirst({
    where: { normalizedUrl }, select: { id: true, name: true, status: true },
  });
  if (existing && existing.id !== excludeId) return existing;
  return null;
}

/** Make sure city/county belong to the chosen state; derive county from city when not given. */
async function resolveGeo(input: OpportunityInputT) {
  const state = await prisma.state.findUnique({ where: { id: input.stateId } });
  if (!state) throw new Error("Selected state does not exist");
  let countyId = input.countyId;
  if (input.cityId) {
    const city = await prisma.city.findUnique({ where: { id: input.cityId } });
    if (!city || city.stateId !== state.id) throw new Error("Selected city is not in the selected state");
    if (!countyId && city.countyId) countyId = city.countyId;
  }
  if (countyId) {
    const county = await prisma.county.findUnique({ where: { id: countyId } });
    if (!county || county.stateId !== state.id) throw new Error("Selected county is not in the selected state");
  }
  return { countryId: state.countryId, stateId: state.id, countyId, cityId: input.cityId };
}

function dataFrom(input: OpportunityInputT) {
  return {
    name: input.name,
    url: input.url.trim(),
    normalizedUrl: normalizeFacebookUrl(input.url),
    type: input.type,
    categoryId: input.categoryId,
    memberCount: input.memberCount,
    membershipStatus: input.membershipStatus,
    joinApproval: input.joinApproval,
    postApproval: input.postApproval,
    businessPromotions: input.businessPromotions,
    affiliatePromotions: input.affiliatePromotions,
    externalLinks: input.externalLinks,
    imagePosts: input.imagePosts,
    videoPosts: input.videoPosts,
    allowedPostingDays: [...new Set(input.allowedPostingDays)].sort(),
    minDaysBetweenPosts: input.minDaysBetweenPosts,
    postingFrequencyNote: input.postingFrequencyNote,
    groupRules: input.groupRules,
    lastVerifiedAt: input.lastVerifiedAt,
    metaPageId: input.type === "PAGE" ? input.metaPageId : null,
    isFavorite: input.isFavorite,
    notes: input.notes,
  };
}

/** Replace a group's niches. The member-scoped client checks the group and every niche are visible to the member. */
export async function setNiches(opportunityId: string, nicheIds: string[]) {
  const ids = [...new Set(nicheIds)];
  await prisma.opportunityNiche.deleteMany({ where: { opportunityId } });
  if (ids.length) await prisma.opportunityNiche.createMany({ data: ids.map((nicheId) => ({ opportunityId, nicheId })) });
}

export async function createOpportunity(input: OpportunityInputT, source = "manual") {
  try {
    normalizeFacebookUrl(input.url);
  } catch (e) {
    if (e instanceof FacebookUrlError) throw new Error(e.message);
    throw e;
  }
  const dup = await findDuplicate(input.url);
  if (dup) throw new DuplicateError(dup);
  const geo = await resolveGeo(input);
  const s = await getSettings();
  const data = dataFrom(input);
  const nextEligibleAt = computeNextEligible(
    { lastPostedAt: null, minDaysBetweenPosts: data.minDaysBetweenPosts, allowedPostingDays: data.allowedPostingDays },
    s.timeZone, s.defaultPostingIntervalDays,
  );
  const created = await prisma.opportunity.create({ data: { ...data, ...geo, nextEligibleAt } });
  await setNiches(created.id, input.nicheIds);
  await logActivity(ACTIONS.OPP_ADDED, "opportunity", created.id, `Added ${created.type.toLowerCase()} "${created.name}"`, { source });
  return created;
}

export async function updateOpportunity(id: string, input: OpportunityInputT) {
  const before = await prisma.opportunity.findUnique({ where: { id } });
  if (!before) throw new Error("Opportunity not found");
  try {
    normalizeFacebookUrl(input.url);
  } catch (e) {
    if (e instanceof FacebookUrlError) throw new Error(e.message);
    throw e;
  }
  const dup = await findDuplicate(input.url, id);
  if (dup) throw new DuplicateError(dup);
  const geo = await resolveGeo(input);
  const s = await getSettings();
  const data = dataFrom(input);
  const nextEligibleAt = computeNextEligible(
    { lastPostedAt: before.lastPostedAt, minDaysBetweenPosts: data.minDaysBetweenPosts, allowedPostingDays: data.allowedPostingDays },
    s.timeZone, s.defaultPostingIntervalDays,
  );
  const updated = await prisma.opportunity.update({ where: { id }, data: { ...data, ...geo, nextEligibleAt } });
  await setNiches(id, input.nicheIds);
  await logChanges(before, updated);
  return updated;
}

const TRACKED: (keyof Opportunity)[] = [
  "name", "url", "type", "stateId", "cityId", "countyId", "categoryId", "memberCount", "businessPromotions",
  "affiliatePromotions", "externalLinks", "imagePosts", "videoPosts", "allowedPostingDays", "minDaysBetweenPosts",
  "postingFrequencyNote", "groupRules", "lastVerifiedAt", "isFavorite", "notes", "metaPageId",
];

export async function logChanges(before: Opportunity, after: Opportunity, tx: ActivityWriter = prisma) {
  const label = `"${after.name}"`;
  if (before.joinApproval !== after.joinApproval || before.postApproval !== after.postApproval) {
    await logActivity(ACTIONS.APPROVAL_CHANGED, "opportunity", after.id,
      `Approval updated for ${label}: join ${APPROVAL[after.joinApproval].label}, post ${APPROVAL[after.postApproval].label}`,
      { from: { join: before.joinApproval, post: before.postApproval }, to: { join: after.joinApproval, post: after.postApproval } }, tx);
  }
  if (before.membershipStatus !== after.membershipStatus) {
    await logActivity(ACTIONS.MEMBERSHIP_CHANGED, "opportunity", after.id,
      `Membership for ${label}: ${MEMBERSHIP[before.membershipStatus].label} → ${MEMBERSHIP[after.membershipStatus].label}`,
      { from: before.membershipStatus, to: after.membershipStatus }, tx);
  }
  const changed = TRACKED.filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
  if (changed.length) {
    await logActivity(ACTIONS.OPP_EDITED, "opportunity", after.id, `Edited ${label} (${changed.join(", ")})`, { fields: changed }, tx);
  }
}

/** Recompute next eligible date for one opportunity (after posting or settings changes). */
export async function refreshEligibility(id: string) {
  const o = await prisma.opportunity.findUnique({ where: { id } });
  if (!o) return;
  const s = await getSettings();
  const nextEligibleAt = computeNextEligible(o, s.timeZone, s.defaultPostingIntervalDays);
  await prisma.opportunity.update({ where: { id }, data: { nextEligibleAt } });
}

export async function refreshAllEligibility() {
  const s = await getSettings();
  const all = await prisma.opportunity.findMany({ select: { id: true, lastPostedAt: true, minDaysBetweenPosts: true, allowedPostingDays: true } });
  for (const o of all) {
    await prisma.opportunity.update({ where: { id: o.id }, data: { nextEligibleAt: computeNextEligible(o, s.timeZone, s.defaultPostingIntervalDays) } });
  }
  return all.length;
}
