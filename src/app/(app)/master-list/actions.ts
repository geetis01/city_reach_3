"use server";
import { autoContribute } from "@/lib/earned-pro";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action";
import {
  createOpportunity, updateOpportunity, formToOpportunityInput, zodMessage, DuplicateError, logChanges, findDuplicate,
} from "@/lib/opportunities";
import { logActivity, ACTIONS } from "@/lib/activity";
import { normalizeFacebookUrl } from "@/lib/url";
import { publishToMaster } from "@/lib/master";

function revalidateAll() {
  revalidatePath("/", "layout");
}

export async function createOpportunityAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const me = await requireOwner();
  const parsed = formToOpportunityInput(fd);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  try {
    const o = await createOpportunity(parsed.data);
    await autoContribute(me, [o.id]);
    revalidateAll();
    return ok(`Saved "${o.name}".`, { id: o.id });
  } catch (e) {
    if (e instanceof DuplicateError) return { ok: false, error: e.message, data: { duplicateId: e.existing.id } };
    return fail((e as Error).message);
  }
}

export async function updateOpportunityAction(id: string, _: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const me = await requireOwner();
  const parsed = formToOpportunityInput(fd);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  try {
    const o = await updateOpportunity(id, parsed.data);
    await autoContribute(me, [o.id]);
    revalidateAll();
    return ok(`Saved changes to "${o.name}".`, { id: o.id });
  } catch (e) {
    if (e instanceof DuplicateError) return { ok: false, error: e.message, data: { duplicateId: e.existing.id } };
    return fail((e as Error).message);
  }
}

/** Live duplicate check while typing a URL. */
export async function checkUrlAction(url: string, excludeId?: string) {
  await requireOwner();
  try {
    const normalized = normalizeFacebookUrl(url);
    const dup = await findDuplicate(url, excludeId);
    return { valid: true, normalized, duplicate: dup };
  } catch (e) {
    return { valid: false, error: (e as Error).message };
  }
}

export async function toggleFavoriteAction(id: string): Promise<ActionResult> {
  await requireOwner();
  const o = await prisma.opportunity.findUnique({ where: { id } });
  if (!o) return fail("Not found");
  const after = await prisma.opportunity.update({ where: { id }, data: { isFavorite: !o.isFavorite } });
  await logChanges(o, after);
  revalidateAll();
  return ok(after.isFavorite ? "Added to favorites" : "Removed from favorites");
}

const QuickField = z.enum(["membershipStatus", "joinApproval", "postApproval"]);
const QuickValues: Record<string, string[]> = {
  membershipStatus: ["NOT_JOINED", "JOINED", "REQUEST_PENDING", "REQUEST_DECLINED", "NOT_APPLICABLE", "NOT_CHECKED"],
  joinApproval: ["NO_APPROVAL", "APPROVAL_REQUIRED", "NOT_CHECKED", "NOT_APPLICABLE"],
  postApproval: ["NO_APPROVAL", "APPROVAL_REQUIRED", "NOT_CHECKED", "NOT_APPLICABLE"],
};

export async function quickUpdateAction(id: string, field: string, value: string): Promise<ActionResult> {
  const me = await requireOwner();
  const f = QuickField.safeParse(field);
  if (!f.success || !QuickValues[f.data].includes(value)) return fail("Invalid value");
  const before = await prisma.opportunity.findUnique({ where: { id } });
  if (!before) return fail("Not found");
  const after = await prisma.opportunity.update({ where: { id }, data: { [f.data]: value, lastVerifiedAt: new Date() } });
  await logChanges(before, after);
  await autoContribute(me, [id]);
  revalidateAll();
  return ok("Updated");
}

export async function archiveOpportunityAction(id: string, archive: boolean): Promise<ActionResult> {
  const me = await requireOwner();
  const o = await prisma.opportunity.update({ where: { id }, data: { status: archive ? "ARCHIVED" : "ACTIVE" } });
  await logActivity(archive ? ACTIONS.OPP_ARCHIVED : ACTIONS.OPP_RESTORED, "opportunity", id,
    `${archive ? "Archived" : "Restored"} "${o.name}"`);
  if (!archive) await autoContribute(me, [id]);
  revalidateAll();
  return ok(archive ? "Archived" : "Restored");
}

// ───────────── Bulk actions ─────────────

const Bulk = z.object({
  ids: z.array(z.string()).min(1, "Select at least one record").max(5000),
  op: z.enum([
    "category", "city", "state", "campaign", "favorite", "unfavorite", "joinApproval", "postApproval", "archive", "restore", "publish", "niche",
  ]),
  value: z.string().optional(),
});

export async function bulkAction(input: z.infer<typeof Bulk>): Promise<ActionResult> {
  const me = await requireOwner();
  const p = Bulk.safeParse(input);
  if (!p.success) return fail(zodMessage(p.error));
  const { ids, op, value } = p.data;
  if (op === "publish") {
    if (!me.isAdmin) return fail("Only admins can publish to the Master List.");
    const r = await publishToMaster(ids);
    await logActivity(ACTIONS.MASTER_LIST, "opportunity", null, `Published to Master List: ${r.created} new, ${r.updated} updated`, { ids });
    revalidateAll();
    return ok(`Master List updated: ${r.created} added, ${r.updated} refreshed.`);
  }
  const where = { id: { in: ids } };
  let summary = "";
  switch (op) {
    case "category": {
      const cat = value ? await prisma.category.findUnique({ where: { id: value } }) : null;
      if (value && !cat) return fail("Category not found");
      await prisma.opportunity.updateMany({ where, data: { categoryId: cat?.id ?? null } });
      summary = `Assigned category "${cat?.name ?? "none"}"`;
      break;
    }
    case "state": {
      const st = await prisma.state.findUnique({ where: { id: value ?? "" } });
      if (!st) return fail("Choose a state");
      // Moving state clears city/county that belong to another state.
      await prisma.$transaction([
        prisma.opportunity.updateMany({ where: { ...where, NOT: { stateId: st.id } }, data: { cityId: null, countyId: null } }),
        prisma.opportunity.updateMany({ where, data: { stateId: st.id, countryId: st.countryId } }),
      ]);
      summary = `Assigned state ${st.name}`;
      break;
    }
    case "city": {
      const city = await prisma.city.findUnique({ where: { id: value ?? "" }, include: { state: true } });
      if (!city) return fail("Choose a city");
      await prisma.opportunity.updateMany({
        where, data: { cityId: city.id, stateId: city.stateId, countryId: city.state.countryId, countyId: city.countyId },
      });
      summary = `Assigned city ${city.name}, ${city.state.abbreviation ?? city.state.name}`;
      break;
    }
    case "campaign": {
      const c = await prisma.campaign.findUnique({ where: { id: value ?? "" } });
      if (!c) return fail("Choose a campaign");
      await prisma.campaignOpportunity.createMany({ data: ids.map((opportunityId) => ({ campaignId: c.id, opportunityId })), skipDuplicates: true });
      summary = `Added to campaign "${c.name}"`;
      break;
    }
    case "niche": {
      const n = await prisma.niche.findUnique({ where: { id: value ?? "" } });
      if (!n) return fail("Choose a niche");
      await prisma.opportunityNiche.createMany({ data: ids.map((opportunityId) => ({ opportunityId, nicheId: n.id })), skipDuplicates: true });
      summary = `Added niche "${n.name}"`;
      break;
    }
    case "favorite":
    case "unfavorite":
      await prisma.opportunity.updateMany({ where, data: { isFavorite: op === "favorite" } });
      summary = op === "favorite" ? "Marked as favorite" : "Removed from favorites";
      break;
    case "joinApproval":
    case "postApproval": {
      if (!QuickValues[op].includes(value ?? "")) return fail("Choose an approval value");
      await prisma.opportunity.updateMany({ where, data: { [op]: value } });
      summary = `Set ${op === "joinApproval" ? "joining" : "posting"} approval to ${value}`;
      await logActivity(ACTIONS.APPROVAL_CHANGED, "opportunity", null, `${summary} on ${ids.length} records`, { ids });
      break;
    }
    case "archive":
    case "restore":
      await prisma.opportunity.updateMany({ where, data: { status: op === "archive" ? "ARCHIVED" : "ACTIVE" } });
      summary = op === "archive" ? "Archived" : "Restored";
      await logActivity(op === "archive" ? ACTIONS.OPP_ARCHIVED : ACTIONS.OPP_RESTORED, "opportunity", null,
        `${summary} ${ids.length} records`, { ids });
      break;
  }
  if (!["archive", "restore", "joinApproval", "postApproval"].includes(op)) {
    await logActivity(ACTIONS.OPP_EDITED, "opportunity", null, `Bulk: ${summary} on ${ids.length} records`, { ids, op, value });
  }
  if (op !== "archive" && op !== "favorite" && op !== "unfavorite" && op !== "campaign") await autoContribute(me, ids);
  revalidateAll();
  return ok(`${summary} — ${ids.length} record${ids.length === 1 ? "" : "s"}.`);
}

// ───────────── Saved filter presets ─────────────

export async function savePresetAction(scope: string, name: string, query: string): Promise<ActionResult> {
  await requireOwner();
  const n = name.trim().slice(0, 80);
  if (!n) return fail("Give the preset a name");
  const q = query.replace(/^\?/, "").slice(0, 2000);
  const existing = await prisma.filterPreset.findFirst({ where: { scope, name: n } });
  if (existing) await prisma.filterPreset.update({ where: { id: existing.id }, data: { query: q } });
  else await prisma.filterPreset.create({ data: { scope, name: n, query: q } });
  revalidatePath("/my-list");
  return ok(`Saved preset "${n}"`);
}

export async function deletePresetAction(id: string): Promise<ActionResult> {
  await requireOwner();
  await prisma.filterPreset.delete({ where: { id } });
  revalidatePath("/my-list");
  return ok("Preset deleted");
}
