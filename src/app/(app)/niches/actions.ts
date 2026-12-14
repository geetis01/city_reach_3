"use server";
import { revalidatePath } from "next/cache";
import { prisma, rawPrisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action";
import { logActivity, ACTIONS } from "@/lib/activity";

/** Members add private niches; admins can also add shared ones for everyone. */
export async function addNicheAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const me = await requireOwner();
  const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  if (!name) return fail("Type a niche name.");
  const shared = me.isAdmin && fd.get("scope") === "shared";
  const clash = await rawPrisma.niche.findFirst({
    where: { name: { equals: name, mode: "insensitive" }, OR: [{ ownerId: null }, { ownerId: me.id }] },
  });
  if (clash) return fail(clash.ownerId ? "You already have that niche." : "That niche is already in the shared list.");
  if (shared) await rawPrisma.niche.create({ data: { name, ownerId: null } });
  else await prisma.niche.create({ data: { name } });
  await logActivity(ACTIONS.CONTENT_CHANGED, "niche", null, `Added ${shared ? "shared" : "private"} niche "${name}"`);
  revalidatePath("/", "layout");
  return ok(`Added "${name}"${shared ? " for all members" : ""}.`);
}

/** Members delete their own niches; admins can also delete shared ones. Group tags are removed, groups are kept. */
export async function deleteNicheAction(id: string): Promise<ActionResult> {
  const me = await requireOwner();
  const n = await rawPrisma.niche.findUnique({ where: { id } });
  if (!n || (n.ownerId !== me.id && !(n.ownerId === null && me.isAdmin))) return fail("Niche not found.");
  await rawPrisma.niche.delete({ where: { id } });
  await logActivity(ACTIONS.CONTENT_CHANGED, "niche", null, `Deleted ${n.ownerId ? "private" : "shared"} niche "${n.name}"`);
  revalidatePath("/", "layout");
  return ok(`Deleted "${n.name}". Groups that had it keep everything else.`);
}
