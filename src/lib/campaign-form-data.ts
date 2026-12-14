import "server-only";
import { prisma } from "./db";
import { getRefData } from "./refdata";

export async function campaignFormOptions() {
  const ref = await getRefData();
  const templates = await prisma.post.findMany({ where: { status: "ACTIVE", isTemplate: true }, orderBy: { title: "asc" }, select: { id: true, title: true } });
  return {
    brands: ref.brands.map((b) => ({ value: b.id, label: b.name })),
    states: ref.stateOptions,
    cities: ref.cityOptions,
    regions: ref.regions.map((r) => ({ value: r.id, label: r.name })),
    templates: templates.map((t) => ({ value: t.id, label: t.title })),
  };
}
