"use server";
import { revalidatePath } from "next/cache";
import { rawPrisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action";
import { logActivity, ACTIONS } from "@/lib/activity";
import { rateLimit } from "@/lib/ratelimit";
import { proProgress } from "@/lib/earned-pro";
import { emailConfigured, sendEmail, appUrl } from "@/lib/email";
import { SUPPORT_EMAIL } from "@/lib/site";

/** A Beginner with enough confirmed Down & Dirty groups claims Pro and agrees to share them. An admin reviews it. */
export async function claimProAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const me = await requireOwner();
  const p = await proProgress(me);
  if (p.pro) return ok("You already have Pro.");
  if (p.pending) return ok("Your claim is already waiting for review.");
  if (!p.eligible) return fail(`You need ${p.threshold} Down & Dirty groups to claim Pro. You have ${p.count}.`);
  if (fd.get("consent") !== "on") return fail("Tick the box to agree to share your Down & Dirty groups on the Master List.");
  if (!(await rateLimit(`claim:${me.id}`, 3, 86400))) return fail("You've claimed several times today. Please try again tomorrow.");
  const now = new Date();
  await rawPrisma.user.update({
    where: { id: me.id },
    data: { upgradeRequestedAt: now, shareConsentAt: now, proClaimDeclinedAt: null, proClaimNote: null },
  });
  await logActivity(ACTIONS.MEMBER_ADMIN, "user", me.id, `Claimed Pro with ${p.count} Down & Dirty groups`);
  if (emailConfigured()) {
    try {
      await sendEmail({
        to: SUPPORT_EMAIL,
        subject: `City Reach Pro claim: ${me.username} (${p.count} Down & Dirty groups)`,
        text: `${me.name ?? me.username} (${me.email}, username ${me.username}) claimed Pro with ${p.count} Down & Dirty groups and agreed to share them on the Master List.\n\nReview the claim: ${await appUrl()}/admin/members/${me.id}\n`,
      });
    } catch { /* the claim is saved for the Admin page either way */ }
  }
  revalidatePath("/", "layout");
  return ok("Claim sent! An admin will review your groups. You'll get an email when Pro is on.");
}
