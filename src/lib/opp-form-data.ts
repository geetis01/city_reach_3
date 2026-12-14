import "server-only";
import type { Opportunity } from "@/generated/prisma/client";
import type { OppFormValues } from "@/components/opportunities/form-values";
import { getRefData } from "./refdata";

export async function oppFormOptions() {
  const ref = await getRefData();
  return {
    states: ref.stateOptions,
    cities: ref.cityOptions,
    counties: ref.counties.map((c) => ({ value: c.id, label: c.name, stateId: c.stateId })),
    categories: ref.categories.map((c) => ({ value: c.id, label: c.name })),
    niches: ref.nicheOptions,
  };
}

export function toFormValues(o: Opportunity & { niches?: { nicheId: string }[] }): OppFormValues {
  return {
    id: o.id, name: o.name, url: o.url, type: o.type, stateId: o.stateId, cityId: o.cityId ?? "", countyId: o.countyId ?? "",
    categoryId: o.categoryId ?? "", memberCount: o.memberCount?.toString() ?? "", membershipStatus: o.membershipStatus,
    joinApproval: o.joinApproval, postApproval: o.postApproval, businessPromotions: o.businessPromotions,
    affiliatePromotions: o.affiliatePromotions, externalLinks: o.externalLinks, imagePosts: o.imagePosts, videoPosts: o.videoPosts,
    allowedPostingDays: o.allowedPostingDays, minDaysBetweenPosts: o.minDaysBetweenPosts?.toString() ?? "",
    postingFrequencyNote: o.postingFrequencyNote ?? "", groupRules: o.groupRules ?? "",
    lastVerifiedAt: o.lastVerifiedAt ? o.lastVerifiedAt.toISOString().slice(0, 10) : "", metaPageId: o.metaPageId ?? "",
    isFavorite: o.isFavorite, notes: o.notes ?? "", nicheIds: (o.niches ?? []).map((n) => n.nicheId),
  };
}
