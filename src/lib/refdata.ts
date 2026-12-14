import "server-only";
import { cache } from "react";
import { prisma } from "./db";
import { getSettings } from "./settings";

/**
 * Cities sent to pages: the ones this member uses (groups, regions, campaigns) plus their default state's.
 * The full list for any other state is fetched on demand from /api/cities.
 */
async function relevantCities() {
  const s = await getSettings();
  const [opp, reg, camp] = await Promise.all([
    prisma.opportunity.findMany({ where: { cityId: { not: null } }, distinct: ["cityId"], select: { cityId: true } }),
    prisma.regionCity.findMany({ select: { cityId: true } }),
    prisma.campaignCity.findMany({ select: { cityId: true } }),
  ]);
  const ids = [...new Set([...opp.map((o) => o.cityId!), ...reg.map((r) => r.cityId), ...camp.map((c) => c.cityId), ...(s.defaultCityId ? [s.defaultCityId] : [])])];
  return prisma.city.findMany({
    where: { OR: [{ id: { in: ids } }, ...(s.defaultStateId ? [{ stateId: s.defaultStateId }] : [])] },
    orderBy: { name: "asc" }, select: { id: true, name: true, stateId: true, countyId: true },
  });
}

export const getRefData = cache(async () => {
  const [states, cities, counties, categories, campaigns, brands, regions, niches] = await Promise.all([
    prisma.state.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, abbreviation: true, countryId: true } }),
    relevantCities(),
    prisma.county.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, stateId: true } }),
    prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.campaign.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { name: "asc" }, select: { id: true, name: true, brandId: true } }),
    prisma.brand.findMany({ where: { status: "ACTIVE" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.region.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    // Shared niches plus the member's own (member-scoped client).
    prisma.niche.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, ownerId: true } }),
  ]);
  const stateById = new Map(states.map((s) => [s.id, s]));
  return {
    states, cities, counties, categories, campaigns, brands, regions, niches,
    nicheOptions: niches.map((n) => ({ value: n.id, label: n.name, hint: n.ownerId ? "mine" : "" })),
    cityOptions: cities.map((c) => ({ value: c.id, label: c.name, hint: stateById.get(c.stateId)?.abbreviation ?? "", stateId: c.stateId })),
    stateOptions: states.map((s) => ({ value: s.id, label: s.name, hint: s.abbreviation ?? "" })),
  };
});
export type RefData = Awaited<ReturnType<typeof getRefData>>;
