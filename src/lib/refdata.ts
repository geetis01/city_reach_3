import "server-only";
import { cache } from "react";
import { prisma } from "./db";

export const getRefData = cache(async () => {
  const [states, cities, counties, categories, campaigns, brands, regions] = await Promise.all([
    prisma.state.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, abbreviation: true, countryId: true } }),
    prisma.city.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, stateId: true, countyId: true } }),
    prisma.county.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, stateId: true } }),
    prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.campaign.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { name: "asc" }, select: { id: true, name: true, brandId: true } }),
    prisma.brand.findMany({ where: { status: "ACTIVE" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.region.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const stateById = new Map(states.map((s) => [s.id, s]));
  return {
    states, cities, counties, categories, campaigns, brands, regions,
    cityOptions: cities.map((c) => ({ value: c.id, label: c.name, hint: stateById.get(c.stateId)?.abbreviation ?? "", stateId: c.stateId })),
    stateOptions: states.map((s) => ({ value: s.id, label: s.name, hint: s.abbreviation ?? "" })),
  };
});
export type RefData = Awaited<ReturnType<typeof getRefData>>;
