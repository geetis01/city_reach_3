"use server";
import { revalidatePath } from "next/cache";
import { rawPrisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action";
import { logActivity, ACTIONS } from "@/lib/activity";

/** Any member can add a niche. It joins the shared niche list, so every member can pick it. */
export async function addNicheAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const me = await requireOwner();
  const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  if (name.length < 2) return fail("Type a niche name of at least 2 characters.");
  const clash = await rawPrisma.niche.findFirst({ where: { ownerId: null, name: { equals: name, mode: "insensitive" } } });
  if (clash) return fail(`"${clash.name}" is already in the niche list. You can pick it on any group.`);
  try {
    await rawPrisma.niche.create({ data: { name, ownerId: null, createdById: me.id } });
  } catch {
    return fail(`"${name}" was just added by someone else. You can pick it on any group.`);
  }
  await logActivity(ACTIONS.CONTENT_CHANGED, "niche", null, `Added niche "${name}" to the shared niche list`);
  revalidatePath("/", "layout");
  return ok(`Added "${name}". Every member can now pick it.`);
}

/**
 * Admins can delete any niche. A member can delete a niche they added while no one else uses it.
 * Group tags are removed; the groups themselves are kept.
 */
export async function deleteNicheAction(id: string): Promise<ActionResult> {
  const me = await requireOwner();
  const n = await rawPrisma.niche.findUnique({ where: { id } });
  if (!n || n.ownerId !== null) return fail("Niche not found.");
  if (!me.isAdmin) {
    if (n.createdById !== me.id) return fail("Only the member who added a niche, or an admin, can delete it.");
    const others = await rawPrisma.opportunityNiche.count({ where: { nicheId: id, opportunity: { OR: [{ ownerId: null }, { ownerId: { not: me.id } }] } } });
    if (others) return fail("Other members or the Master List use this niche now, so it can't be deleted. Ask an admin if it needs to go.");
  }
  await rawPrisma.niche.delete({ where: { id } });
  await logActivity(ACTIONS.CONTENT_CHANGED, "niche", null, `Deleted niche "${n.name}"`);
  revalidatePath("/", "layout");
  return ok(`Deleted "${n.name}". Groups that had it keep everything else.`);
}
