"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action";
import { logActivity, ACTIONS } from "@/lib/activity";
import { isHttpUrl } from "@/lib/url";
import type { Prisma } from "@/generated/prisma/client";

const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
const date = z.string().optional().transform((v, ctx) => {
  if (!v) return null;
  const d = new Date(v + "T12:00:00Z");
  if (isNaN(d.getTime())) { ctx.addIssue({ code: "custom", message: "Invalid date" }); return z.NEVER; }
  return d;
});
const Campaign = z.object({
  name: z.string().trim().min(1, "Campaign name is required").max(200),
  description: opt(5000),
  brandId: opt(50),
  targetAudience: opt(500),
  startDate: date,
  endDate: date,
  status: z.enum(["PLANNED", "ACTIVE", "PAUSED", "COMPLETED", "ARCHIVED"]),
  postingGoal: z.string().optional().transform((v, ctx) => {
    if (!v) return null;
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0) { ctx.addIssue({ code: "custom", message: "Posting goal must be a whole number" }); return z.NEVER; }
    return n;
  }),
  notes: opt(10000),
  businessName: opt(200),
  website: opt(500).refine((v) => !v || isHttpUrl(v), "Website must start with http:// or https://"),
  offer: opt(500),
  price: opt(100),
  contactEmail: opt(200).refine((v) => !v || z.string().email().safeParse(v).success, "Contact email is not valid"),
  phone: opt(40),
  callToAction: opt(300),
}).refine((c) => !c.startDate || !c.endDate || c.endDate >= c.startDate, { message: "End date must be on or after the start date" });

export async function saveCampaignAction(id: string | null, _: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireOwner();
  const p = Campaign.safeParse(Object.fromEntries(fd.entries()));
  if (!p.success) return fail(p.error.issues.map((i) => i.message).join("; "));
  const stateIds = [...new Set(fd.getAll("stateIds").map(String).filter(Boolean))];
  const regionIds = fd.getAll("regionIds").map(String).filter(Boolean);
  let cityIds = [...new Set(fd.getAll("cityIds").map(String).filter(Boolean))];
  if (regionIds.length) {
    const rc = await prisma.regionCity.findMany({ where: { regionId: { in: regionIds } }, select: { cityId: true } });
    cityIds = [...new Set([...cityIds, ...rc.map((r) => r.cityId)])];
  }
  const templateIds = [...new Set(fd.getAll("templateIds").map(String).filter(Boolean))];
  // States of selected cities are always included.
  const cityStates = await prisma.city.findMany({ where: { id: { in: cityIds } }, select: { stateId: true } });
  const allStates = [...new Set([...stateIds, ...cityStates.map((c) => c.stateId)])];

  const c = await prisma.$transaction(async (tx) => {
    const c = id ? await tx.campaign.update({ where: { id }, data: p.data }) : await tx.campaign.create({ data: p.data });
    await tx.campaignState.deleteMany({ where: { campaignId: c.id } });
    await tx.campaignCity.deleteMany({ where: { campaignId: c.id } });
    await tx.campaignTemplate.deleteMany({ where: { campaignId: c.id } });
    if (allStates.length) await tx.campaignState.createMany({ data: allStates.map((stateId) => ({ campaignId: c.id, stateId })) });
    if (cityIds.length) await tx.campaignCity.createMany({ data: cityIds.map((cityId) => ({ campaignId: c.id, cityId })) });
    if (templateIds.length) await tx.campaignTemplate.createMany({ data: templateIds.map((postId) => ({ campaignId: c.id, postId })) });
    return c;
  });
  await logActivity(id ? ACTIONS.CAMPAIGN_EDITED : ACTIONS.CAMPAIGN_CREATED, "campaign", c.id,
    `${id ? "Updated" : "Created"} campaign "${c.name}" (${allStates.length} states, ${cityIds.length} cities)`);
  revalidatePath("/", "layout");
  return ok(id ? "Campaign saved" : "Campaign created", { id: c.id });
}

const AddMatching = z.object({
  downDirtyOnly: z.boolean().default(false),
  favoritesOnly: z.boolean().default(false),
  joinedOnly: z.boolean().default(false),
  type: z.enum(["", "GROUP", "PAGE"]).default(""),
});

/** Adds every active opportunity in the campaign's cities (or states, when no cities are chosen). */
export async function addMatchingOpportunitiesAction(campaignId: string, opts: z.infer<typeof AddMatching>): Promise<ActionResult> {
  await requireOwner();
  const o = AddMatching.parse(opts);
  const c = await prisma.campaign.findUnique({ where: { id: campaignId }, include: { states: true, cities: true } });
  if (!c) return fail("Campaign not found");
  if (!c.cities.length && !c.states.length) return fail("Choose states or cities for this campaign first.");
  const where: Prisma.OpportunityWhereInput = {
    status: "ACTIVE",
    ...(c.cities.length ? { cityId: { in: c.cities.map((x) => x.cityId) } } : { stateId: { in: c.states.map((x) => x.stateId) } }),
    ...(o.type ? { type: o.type } : {}),
    ...(o.downDirtyOnly ? { type: "GROUP", joinApproval: "NO_APPROVAL", postApproval: "NO_APPROVAL" } : {}),
    ...(o.favoritesOnly ? { isFavorite: true } : {}),
    ...(o.joinedOnly ? { membershipStatus: "JOINED" } : {}),
  };
  const opps = await prisma.opportunity.findMany({ where, select: { id: true } });
  const r = await prisma.campaignOpportunity.createMany({ data: opps.map((x) => ({ campaignId, opportunityId: x.id })), skipDuplicates: true });
  await logActivity(ACTIONS.CAMPAIGN_EDITED, "campaign", campaignId, `Added ${r.count} matching opportunities to "${c.name}"`);
  revalidatePath(`/campaigns/${campaignId}`);
  return ok(`Added ${r.count} opportunities (${opps.length - r.count} were already in the campaign).`);
}

export async function removeCampaignOpportunityAction(campaignId: string, opportunityIds: string[]): Promise<ActionResult> {
  await requireOwner();
  const r = await prisma.campaignOpportunity.deleteMany({ where: { campaignId, opportunityId: { in: opportunityIds } } });
  await logActivity(ACTIONS.CAMPAIGN_EDITED, "campaign", campaignId, `Removed ${r.count} opportunities from campaign`, { opportunityIds });
  revalidatePath(`/campaigns/${campaignId}`);
  return ok(`Removed ${r.count} from the campaign. The master records are unchanged.`);
}

export async function setCampaignStatusAction(id: string, status: "PLANNED" | "ACTIVE" | "PAUSED" | "COMPLETED" | "ARCHIVED"): Promise<ActionResult> {
  await requireOwner();
  const c = await prisma.campaign.update({ where: { id }, data: { status } });
  await logActivity(ACTIONS.CAMPAIGN_EDITED, "campaign", id, `Campaign "${c.name}" set to ${status}`);
  revalidatePath("/", "layout");
  return ok("Status updated");
}
