import type {
  ApprovalStatus, MembershipStatus, TriState, PostStatus, CampaignStatus, OpportunityType, RecordStatus, PostingMethod,
} from "@/generated/prisma/enums";

export type Tone = "green" | "red" | "yellow" | "gray" | "blue" | "neutral";

export const APPROVAL: Record<ApprovalStatus, { label: string; tone: Tone }> = {
  NO_APPROVAL: { label: "No approval", tone: "green" },
  APPROVAL_REQUIRED: { label: "Approval required", tone: "red" },
  NOT_CHECKED: { label: "Not checked", tone: "yellow" },
  NOT_APPLICABLE: { label: "Not applicable", tone: "gray" },
};

export const MEMBERSHIP: Record<MembershipStatus, { label: string; tone: Tone }> = {
  NOT_JOINED: { label: "Not joined", tone: "neutral" },
  JOINED: { label: "Joined", tone: "green" },
  REQUEST_PENDING: { label: "Request pending", tone: "yellow" },
  REQUEST_DECLINED: { label: "Request declined", tone: "red" },
  NOT_APPLICABLE: { label: "Not applicable", tone: "gray" },
  NOT_CHECKED: { label: "Not checked", tone: "yellow" },
};

export const TRI: Record<TriState, { label: string; tone: Tone }> = {
  YES: { label: "Yes", tone: "green" },
  NO: { label: "No", tone: "red" },
  UNKNOWN: { label: "Unknown", tone: "yellow" },
};

export const POST_STATUS: Record<PostStatus, { label: string; tone: Tone }> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  SCHEDULED_INTERNAL: { label: "Scheduled internally", tone: "blue" },
  READY_TO_POST: { label: "Ready to post", tone: "blue" },
  POSTED: { label: "Posted", tone: "green" },
  PENDING_APPROVAL: { label: "Pending approval", tone: "yellow" },
  REJECTED: { label: "Rejected", tone: "red" },
  SKIPPED: { label: "Skipped", tone: "gray" },
  FAILED: { label: "Failed", tone: "red" },
};

export const CAMPAIGN_STATUS: Record<CampaignStatus, { label: string; tone: Tone }> = {
  PLANNED: { label: "Planned", tone: "neutral" },
  ACTIVE: { label: "Active", tone: "blue" },
  PAUSED: { label: "Paused", tone: "yellow" },
  COMPLETED: { label: "Completed", tone: "green" },
  ARCHIVED: { label: "Archived", tone: "gray" },
};

export const OPP_TYPE: Record<OpportunityType, string> = { GROUP: "Group", PAGE: "Page" };
export const RECORD_STATUS: Record<RecordStatus, string> = { ACTIVE: "Active", ARCHIVED: "Archived" };
export const METHOD: Record<PostingMethod, string> = { MANUAL: "Manual (owner confirmed)", META_API: "Meta API (official)" };

export const TRI_FIELDS = [
  ["businessPromotions", "Business promotions"],
  ["affiliatePromotions", "Affiliate promotions"],
  ["externalLinks", "External links"],
  ["imagePosts", "Image posts"],
  ["videoPosts", "Video posts"],
] as const;
