import "server-only";
import { rawPrisma, prisma } from "./db";
import type { Prisma, User } from "@/generated/prisma/client";
import { isPro } from "./auth";
import { DOWN_AND_DIRTY_WHERE } from "./opportunity-query";

/**
 * The shared Master List: Opportunity rows with ownerId = NULL, curated by admins.
 * Every member can browse names and places; Facebook links, rules and actions are for Pro members.
 * Pro members copy entries into their own list ("Add to my groups"), where posting works as usual.
 */

export const MASTER_PAGE_SIZE = 50;

export type MasterFilters = { q?: string; stateId?: string; nicheId?: string; type?: "GROUP" | "PAGE"; noApproval?: boolean; nicheOnly?: boolean; contributedById?: string; page?: number };

function masterWhere(f: MasterFilters): Prisma.OpportunityWhereInput {
  const and: Prisma.OpportunityWhereInput[] = [{ ownerId: null, status: "ACTIVE" }];
  if (f.stateId) and.push({ stateId: f.stateId });
  if (f.type) and.push({ type: f.type });
  if (f.nicheId) and.push({ niches: { some: { nicheId: f.nicheId } } });
  if (f.noApproval) and.push({ joinApproval: "NO_APPROVAL", postApproval: "NO_APPROVAL" });
  if (f.nicheOnly) and.push({ niches: { some: { niche: { ownerId: null } } } });
  if (f.contributedById) and.push({ contributedById: f.contributedById });
  const q = f.q?.trim();
  if (q) {
    const c = { contains: q, mode: "insensitive" as const };
    and.push({ OR: [{ name: c }, { city: { name: c } }, { county: { name: c } }, { state: { name: c } }, { category: { name: c } }, { niches: { some: { niche: { name: c, ownerId: null } } } }] });
  }
  return { AND: and };
}

/** Fields every member may see. */
const PUBLIC_SELECT = {
  id: true, name: true, type: true, memberCount: true,
  city: { select: { name: true } }, county: { select: { name: true } },
  state: { select: { name: true, abbreviation: true } }, category: { select: { name: true } },
  // Only shared niches are shown on the Master List.
  niches: { where: { niche: { ownerId: null } }, select: { niche: { select: { name: true } } } },
} as const;

/** Extra fields for Pro members and admins. */
const PRO_SELECT = {
  ...PUBLIC_SELECT,
  url: true, joinApproval: true, postApproval: true, businessPromotions: true, externalLinks: true,
  imagePosts: true, minDaysBetweenPosts: true, groupRules: true, lastVerifiedAt: true,
} as const;

export type MasterRowPublic = Prisma.OpportunityGetPayload<{ select: typeof PUBLIC_SELECT }>;
export type MasterRowPro = Prisma.OpportunityGetPayload<{ select: typeof PRO_SELECT }>;

export async function listMaster(user: Pick<User, "level" | "isAdmin">, f: MasterFilters) {
  const where = masterWhere(f);
  const page = Math.max(1, f.page ?? 1);
  const pro = isPro(user);
  const [total, rows] = await Promise.all([
    rawPrisma.opportunity.count({ where }),
    rawPrisma.opportunity.findMany({
      where, orderBy: [{ state: { name: "asc" } }, { name: "asc" }],
      skip: (page - 1) * MASTER_PAGE_SIZE, take: MASTER_PAGE_SIZE,
      // Beginners never receive links or rules from the server, not just hidden on screen.
      select: pro ? PRO_SELECT : PUBLIC_SELECT,
    }),
  ]);
  return { total, page, pages: Math.max(1, Math.ceil(total / MASTER_PAGE_SIZE)), pro, rows: rows as (MasterRowPublic & Partial<MasterRowPro>)[] };
}

/**
 * Niche Down & Dirty: how many Master List entries each niche has that need no approval to join or post.
 * Counts only, so it is safe to show every member.
 */
export async function nicheDownDirtyCounts(f: Pick<MasterFilters, "stateId" | "type"> = {}) {
  const rows = await rawPrisma.opportunityNiche.groupBy({
    by: ["nicheId"],
    where: { niche: { ownerId: null }, opportunity: masterWhere({ ...f, noApproval: true }) },
    _count: { _all: true },
  });
  const niches = await rawPrisma.niche.findMany({ where: { id: { in: rows.map((r) => r.nicheId) } }, select: { id: true, name: true } });
  const name = new Map(niches.map((n) => [n.id, n.name]));
  return rows
    .map((r) => ({ id: r.nicheId, name: name.get(r.nicheId) ?? "", count: r._count._all }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export async function masterCount() {
  return rawPrisma.opportunity.count({ where: { ownerId: null, status: "ACTIVE" } });
}

/** Fields copied between a member's list and the Master List. Per-member progress (membership, posts, favorites) is not copied. */
export const COPY_FIELDS = [
  "countryId", "stateId", "countyId", "cityId", "name", "url", "normalizedUrl", "type", "categoryId", "memberCount",
  "joinApproval", "postApproval", "businessPromotions", "affiliatePromotions", "externalLinks", "imagePosts", "videoPosts",
  "allowedPostingDays", "minDaysBetweenPosts", "postingFrequencyNote", "groupRules", "lastVerifiedAt",
] as const;

export function pick(o: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const k of COPY_FIELDS) out[k] = o[k];
  return out;
}

/** Pro: copy Master List entries into the signed-in member's own list. Skips ones already there. */
export async function addMasterToMyList(ids: string[]) {
  const masters = await rawPrisma.opportunity.findMany({ where: { id: { in: ids }, ownerId: null, status: "ACTIVE" } });
  const mine = await prisma.opportunity.findMany({ where: { normalizedUrl: { in: masters.map((m) => m.normalizedUrl) } }, select: { normalizedUrl: true } });
  const have = new Set(mine.map((m) => m.normalizedUrl));
  let added = 0;
  for (const m of masters) {
    if (have.has(m.normalizedUrl)) continue;
    // `prisma` (member-scoped) sets ownerId to the signed-in member.
    const copy = await prisma.opportunity.create({ data: { ...(pick(m) as Prisma.OpportunityUncheckedCreateInput), sourceMasterId: m.id } });
    const tags = await rawPrisma.opportunityNiche.findMany({ where: { opportunityId: m.id, niche: { ownerId: null } }, select: { nicheId: true } });
    if (tags.length) await prisma.opportunityNiche.createMany({ data: tags.map((t) => ({ opportunityId: copy.id, nicheId: t.nicheId })), skipDuplicates: true });
    added++;
  }
  return { added, skipped: masters.length - added };
}

/** Admin: publish entries from the admin's own list to the Master List (adds new, refreshes existing by URL). */
export async function publishToMaster(ids: string[]) {
  const own = await prisma.opportunity.findMany({ where: { id: { in: ids } } });
  let created = 0;
  let updated = 0;
  for (const o of own) {
    const data = pick(o) as Prisma.OpportunityUncheckedCreateInput;
    const existing = await rawPrisma.opportunity.findFirst({ where: { ownerId: null, normalizedUrl: o.normalizedUrl } });
    let masterId: string;
    if (existing) {
      await rawPrisma.opportunity.update({ where: { id: existing.id }, data: { ...data, status: "ACTIVE" } });
      masterId = existing.id;
      updated++;
    } else {
      masterId = (await rawPrisma.opportunity.create({ data: { ...data, ownerId: null, contributedById: o.ownerId } })).id;
      created++;
    }
    // Copy only shared niches: private niches are invisible to other members.
    const tags = await rawPrisma.opportunityNiche.findMany({ where: { opportunityId: o.id, niche: { ownerId: null } }, select: { nicheId: true } });
    await rawPrisma.opportunityNiche.deleteMany({ where: { opportunityId: masterId } });
    if (tags.length) await rawPrisma.opportunityNiche.createMany({ data: tags.map((t) => ({ opportunityId: masterId, nicheId: t.nicheId })) });
  }
  return { created, updated };
}

/** Admin: take entries off the Master List. Members' own copies are not affected. */
export async function removeFromMaster(ids: string[]) {
  const r = await rawPrisma.opportunity.deleteMany({ where: { id: { in: ids }, ownerId: null } });
  return r.count;
}


/**
 * Earned Pro: share a member's Down & Dirty groups on the Master List.
 * Only facts about the group are copied (COPY_FIELDS and shared niches), never the member's own progress or notes.
 * New groups are added with the member as contributor. A group already on the Master List is refreshed only when
 * the member's copy was checked more recently; it is never overwritten with older information.
 */
export async function contributeToMaster(ownerId: string, ids?: string[]) {
  const own = await rawPrisma.opportunity.findMany({
    where: { ownerId, status: "ACTIVE", ...DOWN_AND_DIRTY_WHERE, ...(ids ? { id: { in: ids } } : {}) },
    include: { niches: { where: { niche: { ownerId: null } }, select: { nicheId: true } } },
  });
  if (!own.length) return { created: 0, updated: 0, unchanged: 0 };
  const masters = await rawPrisma.opportunity.findMany({
    where: { ownerId: null, normalizedUrl: { in: own.map((o) => o.normalizedUrl) } },
    select: { id: true, normalizedUrl: true, lastVerifiedAt: true },
  });
  const byUrl = new Map(masters.map((m) => [m.normalizedUrl, m]));
  let created = 0, updated = 0, unchanged = 0;
  for (const o of own) {
    const data = pick(o) as Prisma.OpportunityUncheckedCreateInput;
    const m = byUrl.get(o.normalizedUrl);
    let masterId: string;
    if (!m) {
      masterId = (await rawPrisma.opportunity.create({ data: { ...data, ownerId: null, status: "ACTIVE", contributedById: ownerId } })).id;
      created++;
    } else {
      masterId = m.id;
      const newer = o.lastVerifiedAt && (!m.lastVerifiedAt || o.lastVerifiedAt > m.lastVerifiedAt);
      if (newer) { await rawPrisma.opportunity.update({ where: { id: m.id }, data: { ...data, status: "ACTIVE" } }); updated++; }
      else unchanged++;
    }
    if (o.niches.length) {
      await rawPrisma.opportunityNiche.createMany({ data: o.niches.map((n) => ({ opportunityId: masterId, nicheId: n.nicheId })), skipDuplicates: true });
    }
  }
  return { created, updated, unchanged };
}
