"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma, rawPrisma } from "@/lib/db";
import { requireOwner, requireAdmin } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action";
import { logActivity, ACTIONS } from "@/lib/activity";

const name = z.string().trim().min(1, "Name is required").max(120);

async function countyFor(stateId: string, countyName?: string | null) {
  const n = countyName?.trim();
  if (!n) return null;
  const clean = n.replace(/\s+county$/i, "");
  return prisma.county.upsert({ where: { stateId_name: { stateId, name: clean } }, update: {}, create: { stateId, name: clean } });
}

export async function createCityAction(stateId: string, cityName: string, countyName?: string): Promise<ActionResult> {
  await requireOwner();
  const n = name.safeParse(cityName);
  if (!n.success) return fail("City name is required");
  const state = await prisma.state.findUnique({ where: { id: stateId } });
  if (!state) return fail("Choose a state first");
  const county = await countyFor(stateId, countyName);
  const existing = await prisma.city.findFirst({
    where: { stateId, name: { equals: n.data, mode: "insensitive" }, ...(county ? { countyId: county.id } : {}) },
    orderBy: { placeType: "asc" },
  });
  if (existing) return ok("City already exists", { id: existing.id });
  const city = await prisma.city.create({ data: { stateId, name: n.data, countyId: county?.id } });
  await logActivity(ACTIONS.GEO_CHANGED, "city", city.id, `Added city ${city.name}, ${state.abbreviation ?? state.name}`);
  revalidatePath("/", "layout");
  return ok(`Added ${city.name}`, { id: city.id });
}

export async function createCityFormAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return createCityAction(String(fd.get("stateId") ?? ""), String(fd.get("name") ?? ""), String(fd.get("county") ?? ""));
}

export async function updateCityAction(id: string, _: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireAdmin(); // shared by all members
  const n = name.safeParse(fd.get("name"));
  if (!n.success) return fail("City name is required");
  const city = await prisma.city.findUnique({ where: { id } });
  if (!city) return fail("City not found");
  const county = await countyFor(city.stateId, String(fd.get("county") ?? ""));
  try {
    await prisma.$transaction(async (tx) => {
      await tx.city.update({ where: { id }, data: { name: n.data, countyId: county?.id ?? null, notes: String(fd.get("notes") ?? "") || null } });
      // Keep opportunity county in step with its city.
      await rawPrisma.opportunity.updateMany({ where: { cityId: id }, data: { countyId: county?.id ?? null } });
    });
  } catch {
    return fail("Another city in this state already has that name");
  }
  await logActivity(ACTIONS.GEO_CHANGED, "city", id, `Updated city ${n.data}`);
  revalidatePath("/", "layout");
  return ok("City saved");
}

export async function deleteCityAction(id: string): Promise<ActionResult> {
  await requireAdmin(); // shared by all members
  const count = await rawPrisma.opportunity.count({ where: { cityId: id } });
  if (count) return fail(`This city has ${count} opportunities. Move or archive them first.`);
  const c = await prisma.city.delete({ where: { id } });
  await logActivity(ACTIONS.GEO_CHANGED, "city", id, `Deleted empty city ${c.name}`);
  revalidatePath("/", "layout");
  return ok("City deleted");
}

export async function createStateAction(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireAdmin(); // shared by all members
  const n = name.safeParse(fd.get("name"));
  if (!n.success) return fail("State name is required");
  const abbr = String(fd.get("abbreviation") ?? "").trim().toUpperCase().slice(0, 6) || null;
  let countryId = String(fd.get("countryId") ?? "");
  const countryName = String(fd.get("countryName") ?? "").trim();
  if (countryName) {
    const code = String(fd.get("countryCode") ?? "").trim().toUpperCase().slice(0, 3);
    if (!code) return fail("Country code is required for a new country");
    const c = await prisma.country.upsert({ where: { code }, update: {}, create: { code, name: countryName } });
    countryId = c.id;
  }
  if (!countryId) return fail("Choose a country");
  try {
    const s = await prisma.state.create({ data: { name: n.data, abbreviation: abbr, countryId } });
    await logActivity(ACTIONS.GEO_CHANGED, "state", s.id, `Added state ${s.name}`);
  } catch {
    return fail("That state already exists in this country");
  }
  revalidatePath("/", "layout");
  return ok(`Added ${n.data}`);
}

export async function updateStateAction(id: string, _: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireAdmin(); // shared by all members
  const n = name.safeParse(fd.get("name"));
  if (!n.success) return fail("State name is required");
  const abbr = String(fd.get("abbreviation") ?? "").trim().toUpperCase().slice(0, 6) || null;
  try {
    await prisma.state.update({ where: { id }, data: { name: n.data, abbreviation: abbr } });
  } catch {
    return fail("That name is already used");
  }
  await logActivity(ACTIONS.GEO_CHANGED, "state", id, `Updated state ${n.data}`);
  revalidatePath("/", "layout");
  return ok("State saved");
}

// ───────────── Regions (nearby communities grouped without copying records) ─────────────

export async function saveRegionAction(id: string | null, _: ActionResult | null, fd: FormData): Promise<ActionResult> {
  await requireOwner();
  const n = name.safeParse(fd.get("name"));
  if (!n.success) return fail("Region name is required");
  const cityIds = [...new Set(fd.getAll("cityIds").map(String).filter(Boolean))];
  const description = String(fd.get("description") ?? "").trim() || null;
  try {
    const region = await prisma.$transaction(async (tx) => {
      const r = id
        ? await tx.region.update({ where: { id }, data: { name: n.data, description } })
        : await tx.region.create({ data: { name: n.data, description } });
      await tx.regionCity.deleteMany({ where: { regionId: r.id } });
      if (cityIds.length) await tx.regionCity.createMany({ data: cityIds.map((cityId) => ({ regionId: r.id, cityId })) });
      return r;
    });
    await logActivity(ACTIONS.GEO_CHANGED, "region", region.id, `${id ? "Updated" : "Created"} region ${region.name} (${cityIds.length} cities)`);
  } catch {
    return fail("A region with that name already exists");
  }
  revalidatePath("/", "layout");
  return ok("Region saved");
}

export async function deleteRegionAction(id: string): Promise<ActionResult> {
  await requireOwner();
  const r = await prisma.region.delete({ where: { id } });
  await logActivity(ACTIONS.GEO_CHANGED, "region", id, `Deleted region ${r.name} (cities kept)`);
  revalidatePath("/", "layout");
  return ok("Region deleted");
}
