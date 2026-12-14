import "server-only";
import { prisma } from "./db";
import { getRefData } from "./refdata";
import type { CampaignCtx, CityCtx, BrandCtx } from "@/app/(app)/post-builder/post-editor";

/** Cities used for previews: the member's own cities and their default state's, not every US city. */
async function relevantCityList() {
  const ref = await getRefData();
  return prisma.city.findMany({ where: { id: { in: ref.cities.map((c) => c.id) } }, orderBy: { name: "asc" }, include: { state: true, county: true } });
}

export async function postContext() {
  const [cities, campaigns, brands] = await Promise.all([
    relevantCityList(),
    prisma.campaign.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { name: "asc" }, include: { cities: { select: { cityId: true } } } }),
    prisma.brand.findMany({ where: { status: "ACTIVE" }, orderBy: { name: "asc" } }),
  ]);
  return {
    cities: cities.map<CityCtx>((c) => ({ id: c.id, name: c.name, state: c.state.name, stateAbbr: c.state.abbreviation, county: c.county?.name ?? null })),
    campaigns: campaigns.map<CampaignCtx>((c) => ({
      id: c.id, name: c.name, brandId: c.brandId, targetAudience: c.targetAudience, cityIds: c.cities.map((x) => x.cityId),
      businessName: c.businessName, website: c.website, offer: c.offer, price: c.price, contactEmail: c.contactEmail, phone: c.phone, callToAction: c.callToAction,
    })),
    brands: brands.map<BrandCtx>((b) => ({ id: b.id, name: b.name, website: b.website, contactEmail: b.contactEmail, phone: b.phone, defaultCta: b.defaultCta })),
  };
}
