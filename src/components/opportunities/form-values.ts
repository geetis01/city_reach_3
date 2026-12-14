export type OppFormValues = {
  id?: string;
  name: string; url: string; type: "GROUP" | "PAGE"; stateId: string; cityId: string; countyId: string; categoryId: string;
  memberCount: string; membershipStatus: string; joinApproval: string; postApproval: string;
  businessPromotions: string; affiliatePromotions: string; externalLinks: string; imagePosts: string; videoPosts: string;
  allowedPostingDays: number[]; minDaysBetweenPosts: string; postingFrequencyNote: string; groupRules: string;
  lastVerifiedAt: string; metaPageId: string; isFavorite: boolean; notes: string; nicheIds: string[];
};

export const EMPTY_OPP: OppFormValues = {
  name: "", url: "", type: "GROUP", stateId: "", cityId: "", countyId: "", categoryId: "", memberCount: "",
  membershipStatus: "NOT_CHECKED", joinApproval: "NOT_CHECKED", postApproval: "NOT_CHECKED",
  businessPromotions: "UNKNOWN", affiliatePromotions: "UNKNOWN", externalLinks: "UNKNOWN", imagePosts: "UNKNOWN", videoPosts: "UNKNOWN",
  allowedPostingDays: [], minDaysBetweenPosts: "", postingFrequencyNote: "", groupRules: "", lastVerifiedAt: "", metaPageId: "",
  isFavorite: false, notes: "", nicheIds: [],
};

