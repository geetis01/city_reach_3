import "server-only";
import type { User } from "@/generated/prisma/client";
import { rawPrisma } from "./db";
import { DOWN_AND_DIRTY_WHERE } from "./opportunity-query";
import { contributeToMaster } from "./master";

/**
 * Earned Pro. A Beginner who has at least `threshold` confirmed Down & Dirty groups (joining and posting both
 * "No approval") can claim Pro, agreeing that their Down & Dirty groups are shared on the Master List.
 * An admin reviews the claim. Once approved, the member's new and updated Down & Dirty groups go to the
 * Master List automatically.
 */

const SITE = "site"; // AppSetting owner for site-wide settings
const THRESHOLD_KEY = "proThreshold";
export const DEFAULT_PRO_THRESHOLD = 100;

export async function getProThreshold(): Promise<number> {
  const row = await rawPrisma.appSetting.findUnique({ where: { ownerId_key: { ownerId: SITE, key: THRESHOLD_KEY } } });
  const n = Number(row?.value);
  return Number.isInteger(n) && n >= 1 ? n : DEFAULT_PRO_THRESHOLD;
}

export async function setProThreshold(n: number) {
  await rawPrisma.appSetting.upsert({
    where: { ownerId_key: { ownerId: SITE, key: THRESHOLD_KEY } },
    create: { ownerId: SITE, key: THRESHOLD_KEY, value: n },
    update: { value: n },
  });
}

/** The member's own active Down & Dirty groups: the same rule as the Down & Dirty page. */
export function downDirtyCount(userId: string) {
  return rawPrisma.opportunity.count({ where: { ownerId: userId, status: "ACTIVE", ...DOWN_AND_DIRTY_WHERE } });
}

type ProUser = Pick<User, "id" | "level" | "isAdmin" | "upgradeRequestedAt" | "proEarnedAt" | "proClaimDeclinedAt" | "proClaimNote" | "shareConsentAt">;

export async function proProgress(u: ProUser) {
  const [count, threshold] = await Promise.all([downDirtyCount(u.id), getProThreshold()]);
  const pro = u.level === "PRO" || u.isAdmin;
  const pending = !pro && Boolean(u.upgradeRequestedAt);
  return {
    count, threshold, pro, pending,
    earned: Boolean(u.proEarnedAt),
    eligible: !pro && !pending && count >= threshold,
    percent: Math.min(100, Math.round((count / threshold) * 100)),
    declinedAt: !pro && !pending ? u.proClaimDeclinedAt : null,
    declineNote: !pro && !pending ? u.proClaimNote : null,
  };
}

/** True when this member's Down & Dirty groups are shared automatically. */
export function sharesAutomatically(u: Pick<User, "level" | "proEarnedAt" | "shareConsentAt" | "disabledAt">) {
  return u.level === "PRO" && Boolean(u.proEarnedAt && u.shareConsentAt) && !u.disabledAt;
}

/**
 * After a member saves groups: share any that qualify, if they earned Pro by sharing.
 * Never blocks or fails the member's own save.
 */
export async function autoContribute(u: Pick<User, "id" | "level" | "proEarnedAt" | "shareConsentAt" | "disabledAt">, ids?: string[]) {
  if (!sharesAutomatically(u)) return;
  try {
    await contributeToMaster(u.id, ids);
  } catch (e) {
    console.error("[auto-contribute]", e instanceof Error ? e.message : e);
  }
}
