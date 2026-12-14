import "server-only";
import { prisma } from "./db";
import type { Prisma } from "@/generated/prisma/client";

export const ACTIONS = {
  OPP_ADDED: "opportunity.added",
  OPP_EDITED: "opportunity.edited",
  OPP_ARCHIVED: "opportunity.archived",
  OPP_RESTORED: "opportunity.restored",
  APPROVAL_CHANGED: "approval.changed",
  MEMBERSHIP_CHANGED: "membership.changed",
  POSTING: "posting.activity",
  CAMPAIGN_CREATED: "campaign.created",
  CAMPAIGN_EDITED: "campaign.edited",
  IMPORT: "data.import",
  EXPORT: "data.export",
  BACKUP_CREATED: "backup.created",
  BACKUP_RESTORED: "backup.restored",
  GEO_CHANGED: "geography.changed",
  CONTENT_CHANGED: "content.changed",
  SETTINGS_CHANGED: "settings.changed",
  AUTH: "auth",
  MASTER_LIST: "master.list",
  MEMBER_ADMIN: "member.admin",
} as const;

/** Anything that can write an activity row: the member-scoped client, a transaction, or the raw client. */
export type ActivityWriter = { activityLog: { create: (args: { data: Prisma.ActivityLogUncheckedCreateInput }) => Promise<unknown> } };

export async function logActivity(
  action: string,
  entityType: string,
  entityId: string | null,
  summary: string,
  details?: Prisma.InputJsonValue,
  tx: ActivityWriter = prisma,
) {
  await tx.activityLog.create({ data: { action, entityType, entityId, summary, details } });
}
