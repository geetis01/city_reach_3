"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { rawPrisma } from "@/lib/db";
import { requireOwner, requireAdmin, isPro } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action";
import { addMasterToMyList, removeFromMaster } from "@/lib/master";
import { logActivity, ACTIONS } from "@/lib/activity";
import { rateLimit } from "@/lib/ratelimit";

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

const Report = z.object({
  id: z.string().min(1).max(50),
  reason: z.enum(["NEEDS_APPROVAL", "BROKEN_LINK", "NOT_RELEVANT", "OTHER"]),
  note: z.string().trim().max(500).optional(),
});

/** Pro members report a Master List entry that is wrong. Admins see open reports on the Admin page. */
export async function reportMasterAction(input: z.infer<typeof Report>): Promise<ActionResult> {
  const me = await requireOwner();
  if (!isPro(me)) return fail("Reporting is for Pro members.");
  const p = Report.safeParse(input);
  if (!p.success) return fail("Choose what's wrong.");
  if (!(await rateLimit(`report:${me.id}`, 20, 86400))) return fail("You've sent a lot of reports today. Please try again tomorrow.");
  const entry = await rawPrisma.opportunity.findFirst({ where: { id: p.data.id, ownerId: null } });
  if (!entry) return fail("That entry is no longer on the Master List.");
  const open = await rawPrisma.masterReport.findFirst({ where: { opportunityId: entry.id, reporterId: me.id, resolvedAt: null } });
  if (open) return ok("You've already reported this entry. Thanks — an admin will check it.");
  await rawPrisma.masterReport.create({ data: { opportunityId: entry.id, reporterId: me.id, reason: p.data.reason, note: p.data.note || null } });
  await logActivity(ACTIONS.MASTER_LIST, "opportunity", entry.id, `Reported Master List entry "${entry.name}"`);
  return ok("Thanks! An admin will check this entry.");
}
