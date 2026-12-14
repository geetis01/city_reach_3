"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { rawPrisma } from "@/lib/db";
import { requireOwner, requireAdmin, isPro } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action";
import { addMasterToMyList, removeFromMaster } from "@/lib/master";
import { logActivity, ACTIONS } from "@/lib/activity";
import { rateLimit } from "@/lib/ratelimit";
import { emailConfigured, sendEmail, appUrl } from "@/lib/email";
import { SUPPORT_EMAIL } from "@/lib/site";

const Ids = z.array(z.string().min(1).max(50)).min(1, "Select at least one entry").max(500);

export async function addToMyListAction(ids: string[]): Promise<ActionResult> {
  const me = await requireOwner();
  if (!isPro(me)) return fail("The Master List is a Pro feature.");
  const p = Ids.safeParse(ids);
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Invalid selection");
  const r = await addMasterToMyList(p.data);
  await logActivity(ACTIONS.OPP_ADDED, "opportunity", null, `Added ${r.added} from the Master List`, { ids: p.data });
  revalidatePath("/", "layout");
  if (!r.added) return ok("Already in your list — nothing new to add.");
  return ok(`Added ${r.added} to My Groups & Pages${r.skipped ? ` (${r.skipped} already there)` : ""}.`);
}

export async function removeFromMasterAction(ids: string[]): Promise<ActionResult> {
  await requireAdmin();
  const p = Ids.safeParse(ids);
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Invalid selection");
  const n = await removeFromMaster(p.data);
  await logActivity(ACTIONS.MASTER_LIST, "opportunity", null, `Removed ${n} from the Master List`, { ids: p.data });
  revalidatePath("/master-list");
  return ok(`Removed ${n} from the Master List. Members' own copies are unchanged.`);
}

/** Records the request for the admin screen and, when email is set up, notifies support. */
export async function requestUpgradeAction(): Promise<ActionResult> {
  const me = await requireOwner();
  if (isPro(me)) return ok("You already have Pro.");
  if (!(await rateLimit(`upgrade:${me.id}`, 2, 86400))) return ok("Your request is already in. We'll be in touch.");
  await rawPrisma.user.update({ where: { id: me.id }, data: { upgradeRequestedAt: new Date() } });
  if (emailConfigured()) {
    try {
      await sendEmail({
        to: SUPPORT_EMAIL,
        subject: `City Reach Pro request: ${me.username}`,
        text: `${me.name ?? me.username} (${me.email}, username ${me.username}) asked for Pro access.\n\nOpen the admin screen to upgrade them: ${await appUrl()}/admin\n`,
      });
    } catch { /* the request is still saved for the admin screen */ }
  }
  return ok("Request sent. You'll get Pro as soon as it's approved.");
}
