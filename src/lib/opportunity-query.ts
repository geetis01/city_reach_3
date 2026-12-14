import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { addDaysToKey, dateKeyInZone, startOfDayInZone, weekdayInZone } from "./eligibility";

export type OppFilters = {
  q?: string;
  state?: string;
  city?: string;
  county?: string;
  category?: string;
  niche?: string;
  type?: "GROUP" | "PAGE" | "";
  membership?: string;
  joinApproval?: string;
  postApproval?: string;
  status?: "ACTIVE" | "ARCHIVED" | "ALL";
  favorite?: "1" | "";
  eligible?: "1" | "";
  downDirty?: "1" | "";
  joined?: "1" | "";
  promo?: string; // comma list of permission fields that must be YES
  campaign?: string;
  brand?: string;
  region?: string;
  sort?: string;
  dir?: "asc" | "desc";
  page?: number;
  size?: number;
};

export const SORTABLE: Record<string, (dir: Prisma.SortOrder) => Prisma.OpportunityOrderByWithRelationInput> = {
  name: (d) => ({ name: d }),
  state: (d) => ({ state: { name: d } }),
  city: (d) => ({ city: { name: d } }),
  members: (d) => ({ memberCount: { sort: d, nulls: "last" } }),
  lastPosted: (d) => ({ lastPostedAt: { sort: d, nulls: "last" } }),
  nextEligible: (d) => ({ nextEligibleAt: { sort: d, nulls: "first" } }),
  updated: (d) => ({ updatedAt: d }),
  added: (d) => ({ createdAt: d }),
  posts: (d) => ({ totalPosts: d }),
  verified: (d) => ({ lastVerifiedAt: { sort: d, nulls: "last" } }),
};

const PROMO_FIELDS = new Set(["businessPromotions", "affiliatePromotions", "externalLinks", "imagePosts", "videoPosts"]);
const enumOk = (v: string | undefined, allowed: string[]) => (v && allowed.includes(v) ? v : undefined);

export function parseFilters(sp: Record<string, string | string[] | undefined>): OppFilters {
  const g = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  };
  return {
    q: g("q")?.slice(0, 200),
    state: g("state"),
    city: g("city"),
    county: g("county"),
    category: g("category"),
    niche: g("niche"),
    type: enumOk(g("type"), ["GROUP", "PAGE"]) as OppFilters["type"],
    membership: g("membership"),
    joinApproval: g("joinApproval"),
    postApproval: g("postApproval"),
    status: (enumOk(g("status"), ["ACTIVE", "ARCHIVED", "ALL"]) ?? "ACTIVE") as OppFilters["status"],
    favorite: g("favorite") === "1" ? "1" : "",
    eligible: g("eligible") === "1" ? "1" : "",
    downDirty: g("downDirty") === "1" ? "1" : "",
    joined: g("joined") === "1" ? "1" : "",
    promo: g("promo"),
    campaign: g("campaign"),
    brand: g("brand"),
    region: g("region"),
    sort: g("sort") && SORTABLE[g("sort")!] ? g("sort") : "name",
    dir: g("dir") === "desc" ? "desc" : "asc",
    page: Math.max(1, Number(g("page") ?? 1) || 1),
    size: Math.min(200, Math.max(10, Number(g("size") ?? 50) || 50)),
  };
}

/** Down & Dirty: a GROUP where joining AND posting are confirmed to need no approval. Unknown never qualifies. */
export const DOWN_AND_DIRTY_WHERE: Prisma.OpportunityWhereInput = {
  type: "GROUP",
  joinApproval: "NO_APPROVAL",
  postApproval: "NO_APPROVAL",
};

export function eligibleTodayWhere(timeZone: string, now = new Date()): Prisma.OpportunityWhereInput {
  const todayKey = dateKeyInZone(now, timeZone);
  const startTomorrow = startOfDayInZone(addDaysToKey(todayKey, 1), timeZone);
  const wd = weekdayInZone(now, timeZone);
  return {
    AND: [
      { OR: [{ nextEligibleAt: null }, { nextEligibleAt: { lt: startTomorrow } }] },
      { OR: [{ allowedPostingDays: { isEmpty: true } }, { allowedPostingDays: { has: wd } }] },
    ],
  };
}

export function buildWhere(f: OppFilters, timeZone: string): Prisma.OpportunityWhereInput {
  const and: Prisma.OpportunityWhereInput[] = [];
  if (f.status !== "ALL") and.push({ status: f.status ?? "ACTIVE" });
  if (f.state) and.push({ stateId: f.state });
  if (f.city) and.push({ cityId: f.city });
  if (f.county) and.push({ countyId: f.county });
  if (f.category) and.push(f.category === "none" ? { categoryId: null } : { categoryId: f.category });
  if (f.niche) and.push({ niches: { some: { nicheId: f.niche } } });
  if (f.type) and.push({ type: f.type });
  if (f.membership) and.push({ membershipStatus: f.membership as never });
  if (f.joinApproval) and.push({ joinApproval: f.joinApproval as never });
  if (f.postApproval) and.push({ postApproval: f.postApproval as never });
  if (f.favorite) and.push({ isFavorite: true });
  if (f.downDirty) and.push(DOWN_AND_DIRTY_WHERE);
  if (f.joined) and.push({ membershipStatus: "JOINED" });
  if (f.eligible) and.push(eligibleTodayWhere(timeZone));
  if (f.campaign) and.push({ campaigns: { some: { campaignId: f.campaign } } });
  if (f.brand) and.push({ campaigns: { some: { campaign: { brandId: f.brand } } } });
  if (f.region) and.push({ city: { regions: { some: { regionId: f.region } } } });
  if (f.promo) {
    for (const p of f.promo.split(",")) if (PROMO_FIELDS.has(p)) and.push({ [p]: "YES" } as Prisma.OpportunityWhereInput);
  }
  if (f.q) {
    const c = { contains: f.q, mode: "insensitive" as const };
    and.push({
      OR: [
        { name: c }, { url: c }, { normalizedUrl: c }, { notes: c }, { groupRules: c },
        { state: { name: c } }, { state: { abbreviation: c } }, { city: { name: c } }, { county: { name: c } },
        { category: { name: c } },
        { niches: { some: { niche: { name: c } } } },
        { campaigns: { some: { campaign: { name: c } } } },
        { campaigns: { some: { campaign: { brand: { name: c } } } } },
      ],
    });
  }
  return and.length ? { AND: and } : {};
}

export function buildOrder(f: OppFilters): Prisma.OpportunityOrderByWithRelationInput[] {
  const fn = SORTABLE[f.sort ?? "name"] ?? SORTABLE.name;
  return [fn(f.dir ?? "asc"), { id: "asc" }];
}

export const OPP_LIST_INCLUDE = {
  state: { select: { id: true, name: true, abbreviation: true } },
  city: { select: { id: true, name: true } },
  county: { select: { id: true, name: true } },
  category: { select: { id: true, name: true } },
  niches: { select: { niche: { select: { name: true } } } },
} satisfies Prisma.OpportunityInclude;
