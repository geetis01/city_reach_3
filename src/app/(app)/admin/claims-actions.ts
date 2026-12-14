"use server";
import { revalidatePath } from "next/cache";
import { rawPrisma as prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action";
import { logActivity, ACTIONS } from "@/lib/activity";
import { contributeToMaster } from "@/lib/master";
import { setProThreshold } from "@/lib/earned-pro";
import { emailConfigured, sendEmail, appUrl } from "@/lib/email";
import { SUPPORT_EMAIL } from "@/lib/site";

async function notify(to: string | null, subject: string, text: string) {
  if (!to || !emailConfigured()) return;
  try { await sendEmail({ to, subject, text }); } catch (e) { console.error("[claim-email]", e instanceof Error ? e.message : e); }
}

/** Approve an earned-Pro claim: share the member's Down & Dirty groups on the Master List and turn on Pro. */
export async function approveClaimAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const u = await prisma.user.findUnique({ where: { id } });
  if (!u) return fail("Member not found.");
  if (!u.upgradeRequestedAt || u.level === "PRO") return fail("This member has no claim waiting.");
  if (!u.shareConsentAt) return fail("This member hasn't agreed to share their groups, so the claim can't be approved.");
  const r = await contributeToMaster(u.id);
  await prisma.user.update({
    where: { id },
    data: { level: "PRO", proEarnedAt: new Date(), upgradeRequestedAt: null, proClaimDeclinedAt: null, proClaimNote: null },
  });
  await logActivity(ACTIONS.MEMBER_ADMIN, "user", id, `Approved earned Pro for ${u.username}: ${r.created} new Master List entries, ${r.updated} refreshed`);
  await notify(u.email, "You earned City Reach Pro!",
    `Hi ${u.name ?? u.username},\n\nThank you for building your Down & Dirty list! Your Pro account is on: the Master List and Niche Down & Dirty are fully open to you.\n\n` +
    `Your Down & Dirty groups are now on the Master List (${r.created} new). From now on, groups you add or update in your Down & Dirty list are shared there automatically.\n\n` +
    `Open the Master List: ${await appUrl()}/master-list\n\nQuestions? Email ${SUPPORT_EMAIL}.\n`);
  revalidatePath("/admin", "layout");
  return ok(`${u.username} is now Pro. Master List: ${r.created} added, ${r.updated} refreshed, ${r.unchanged} already up to date.`);
}

/** Decline a claim with a reason the member sees. They can fix things and claim again. */
export async function declineClaimAction(id: string, _: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const note = String(fd.get("note") ?? "").trim().slice(0, 500);
  if (!note) return fail("Tell the member why, so they can fix it.");
  const u = await prisma.user.findUnique({ where: { id } });
  if (!u?.upgradeRequestedAt) return fail("This member has no claim waiting.");
  await prisma.user.update({ where: { id }, data: { upgradeRequestedAt: null, proClaimDeclinedAt: new Date(), proClaimNote: note } });
  await logActivity(ACTIONS.MEMBER_ADMIN, "user", id, `Declined Pro claim for ${u.username}: ${note}`);
  await notify(u.email, "About your City Reach Pro claim",
    `Hi ${u.name ?? u.username},\n\nThanks for claiming Pro. We couldn't approve it yet:\n\n${note}\n\nOnce that's fixed, claim again here: ${await appUrl()}/earn-pro\n\nQuestions? Email ${SUPPORT_EMAIL}.\n`);
  revalidatePath("/admin", "layout");
  return ok(`Claim declined. ${u.username} was emailed the reason.`);
}

/** Take every Master List entry a member contributed off the list (members' own copies stay). */
export async function removeContributionsAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const u = await prisma.user.findUnique({ where: { id }, select: { username: true } });
  const r = await prisma.opportunity.deleteMany({ where: { ownerId: null, contributedById: id } });
  await logActivity(ACTIONS.MASTER_LIST, "user", id, `Removed ${r.count} Master List entries contributed by ${u?.username ?? "a member"}`);
  revalidatePath("/", "layout");
  return ok(`Removed ${r.count} Master List entr${r.count === 1 ? "y" : "ies"}.`);
}

export async function setProThresholdAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const n = Number(fd.get("threshold"));
  if (!Number.isInteger(n) || n < 1 || n > 10000) return fail("Enter a whole number from 1 to 10,000.");
  await setProThreshold(n);
  await logActivity(ACTIONS.MEMBER_ADMIN, "setting", null, `Earned-Pro requirement set to ${n} Down & Dirty groups`);
  revalidatePath("/", "layout");
  return ok(`Members now need ${n} Down & Dirty groups to claim Pro.`);
}

/** Reports: dismiss them, or remove the entry (which also closes its reports). */
export async function dismissReportsAction(opportunityId: string): Promise<ActionResult> {
  await requireAdmin();
  const r = await prisma.masterReport.updateMany({ where: { opportunityId, resolvedAt: null }, data: { resolvedAt: new Date() } });
  revalidatePath("/admin", "layout");
  return ok(`Dismissed ${r.count} report${r.count === 1 ? "" : "s"}.`);
}

export async function removeReportedEntryAction(opportunityId: string): Promise<ActionResult> {
  await requireAdmin();
  const o = await prisma.opportunity.findFirst({ where: { id: opportunityId, ownerId: null } });
  if (!o) return fail("That entry is already gone.");
  await prisma.opportunity.delete({ where: { id: o.id } });
  await logActivity(ACTIONS.MASTER_LIST, "opportunity", null, `Removed reported Master List entry "${o.name}"`);
  revalidatePath("/", "layout");
  return ok(`Removed "${o.name}" from the Master List. Members' own copies are unchanged.`);
}
