import { ownerOrNull } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { buildOrder, buildWhere, parseFilters, OPP_LIST_INCLUDE } from "@/lib/opportunity-query";
import { toCsv } from "@/lib/csv";
import { EXPORT_HEADERS } from "@/lib/import-fields";
import { APPROVAL, MEMBERSHIP, TRI, POST_STATUS, METHOD } from "@/lib/labels";
import { WEEKDAYS } from "@/lib/eligibility";
import { logActivity, ACTIONS } from "@/lib/activity";

export const dynamic = "force-dynamic";

const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

export async function GET(req: Request) {
  if (!(await ownerOrNull())) return new Response("Unauthorized", { status: 401 });
  const url = new URL(req.url);
  const sp = Object.fromEntries(url.searchParams.entries());
  const format = sp.format === "json" ? "json" : "csv";
  const entity = sp.entity ?? "opportunities";
  const stamp = new Date().toISOString().slice(0, 10);
  const s = await getSettings();

  if (entity === "template") {
    const body = toCsv(EXPORT_HEADERS.slice(1, EXPORT_HEADERS.length - 5), []);
    return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="city-reach-import-template.csv"` } });
  }

  if (entity === "history") {
    const where: Record<string, unknown> = {};
    if (sp.status) where.status = sp.status;
    if (sp.campaign) where.campaignId = sp.campaign;
    if (sp.brand) where.brandId = sp.brand;
    if (sp.method) where.method = sp.method;
    const rows = await prisma.postingHistory.findMany({ where, orderBy: { occurredAt: "desc" }, include: { brand: true, campaign: true }, take: 100000 });
    await logActivity(ACTIONS.EXPORT, "history", null, `Exported ${rows.length} posting history entries (${format.toUpperCase()})`);
    if (format === "json") return json(rows, `city-reach-history-${stamp}.json`);
    return csv(toCsv(["Date and time", "Brand", "Campaign", "Facebook opportunity", "City", "State", "Post content", "Posting method", "Posting status", "Facebook post URL", "Notes"],
      rows.map((h) => [h.occurredAt.toISOString(), h.brand?.name, h.campaign?.name, h.opportunityName, h.cityName, h.stateName, h.content, METHOD[h.method], POST_STATUS[h.status].label, h.facebookPostUrl, h.notes])),
      `city-reach-history-${stamp}.csv`);
  }

  // Opportunities: selected ids, or the current filters (status defaults to ALL when exporting with ?all=1)
  const f = parseFilters(sp);
  const ids = sp.ids?.split(",").filter(Boolean).slice(0, 10000);
  const where = ids?.length ? { id: { in: ids } } : buildWhere({ ...f, status: sp.all === "1" ? "ALL" : f.status }, s.timeZone);
  const rows = await prisma.opportunity.findMany({ where, orderBy: buildOrder(f), include: OPP_LIST_INCLUDE });
  await logActivity(ACTIONS.EXPORT, "opportunity", null, `Exported ${rows.length} opportunities (${format.toUpperCase()})`, { ids: ids?.length ?? null, filters: sp });
  if (format === "json") return json(rows.map(({ state, city, county, category, ...r }) => ({ ...r, state: state.name, city: city?.name ?? null, county: county?.name ?? null, category: category?.name ?? null })), `city-reach-opportunities-${stamp}.json`);
  const country = new Map((await prisma.country.findMany()).map((c) => [c.id, c.name]));
  return csv(toCsv(EXPORT_HEADERS, rows.map((o) => [
    o.id, o.name, o.url, o.type === "GROUP" ? "Group" : "Page", country.get(o.countryId), o.state.name, o.county?.name, o.city?.name, o.category?.name,
    o.memberCount, MEMBERSHIP[o.membershipStatus].label, APPROVAL[o.joinApproval].label, APPROVAL[o.postApproval].label,
    TRI[o.businessPromotions].label, TRI[o.affiliatePromotions].label, TRI[o.externalLinks].label, TRI[o.imagePosts].label, TRI[o.videoPosts].label,
    o.allowedPostingDays.map((d) => WEEKDAYS[d]).join(", "), o.minDaysBetweenPosts, o.postingFrequencyNote, o.groupRules, day(o.lastVerifiedAt),
    o.isFavorite ? "Yes" : "No", o.status === "ACTIVE" ? "Active" : "Archived", o.notes,
    o.lastPostedAt?.toISOString(), day(o.nextEligibleAt), o.totalPosts, o.createdAt.toISOString(), o.updatedAt.toISOString(),
  ])), `city-reach-opportunities-${stamp}.csv`);
}

function csv(body: string, filename: string) {
  return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" } });
}
function json(data: unknown, filename: string) {
  return new Response(JSON.stringify(data, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" } });
}
