import "server-only";
import { prisma } from "./db";
import { normalizeFacebookUrl } from "./url";
import { getSettings } from "./settings";
import { computeNextEligible } from "./eligibility";
import { logActivity, ACTIONS } from "./activity";
import { IMPORT_FIELDS, type ImportFieldKey } from "./import-fields";
import { createSnapshot } from "./backup";
import type { ApprovalStatus, MembershipStatus, TriState, Prisma } from "@/generated/prisma/client";

export const MAX_IMPORT_ROWS = 5000;
export type MappedRow = Partial<Record<ImportFieldKey, string>>;

export type RowResult = {
  row: number; // 1-based data row number (header is row 1 in the file, so file line = row + 1)
  outcome: "new" | "duplicate-existing" | "duplicate-in-file" | "error" | "update";
  name: string;
  url: string;
  errors: string[];
  warnings: string[];
  existingId?: string;
  changes?: string[];
  data?: ParsedRow;
};

type ParsedRow = {
  name: string; url: string; normalizedUrl: string; type: "GROUP" | "PAGE";
  countryId: string; stateId: string; stateName: string; countyName: string | null; cityName: string | null; categoryName: string | null;
  provided: Set<ImportFieldKey>;
  fields: {
    memberCount: number | null; membershipStatus: MembershipStatus; joinApproval: ApprovalStatus; postApproval: ApprovalStatus;
    businessPromotions: TriState; affiliatePromotions: TriState; externalLinks: TriState; imagePosts: TriState; videoPosts: TriState;
    allowedPostingDays: number[]; minDaysBetweenPosts: number | null; postingFrequencyNote: string | null; groupRules: string | null;
    lastVerifiedAt: Date | null; isFavorite: boolean; status: "ACTIVE" | "ARCHIVED"; notes: string | null;
  };
};

const lc = (s: string | undefined) => (s ?? "").trim().toLowerCase();

function parseApproval(v: string | undefined, errs: string[], label: string): ApprovalStatus {
  const s = lc(v).replace(/_/g, " ");
  if (!s || ["not checked", "unknown", "?", "unchecked"].includes(s)) return "NOT_CHECKED";
  if (["no approval", "none", "no", "not required", "no approval required", "false"].includes(s)) return "NO_APPROVAL";
  if (["approval required", "required", "yes", "true", "admin approval"].includes(s)) return "APPROVAL_REQUIRED";
  if (["not applicable", "n/a", "na"].includes(s)) return "NOT_APPLICABLE";
  errs.push(`${label}: "${v}" is not one of No approval / Approval required / Not checked / Not applicable`);
  return "NOT_CHECKED";
}

function parseMembership(v: string | undefined, errs: string[]): MembershipStatus {
  const s = lc(v).replace(/_/g, " ");
  const map: Record<string, MembershipStatus> = {
    "": "NOT_CHECKED", "not checked": "NOT_CHECKED", unknown: "NOT_CHECKED", "not joined": "NOT_JOINED", joined: "JOINED", member: "JOINED",
    "request pending": "REQUEST_PENDING", pending: "REQUEST_PENDING", "request declined": "REQUEST_DECLINED", declined: "REQUEST_DECLINED",
    "not applicable": "NOT_APPLICABLE", "n/a": "NOT_APPLICABLE",
  };
  if (s in map) return map[s];
  errs.push(`Membership status: "${v}" is not recognized`);
  return "NOT_CHECKED";
}

function parseTri(v: string | undefined, errs: string[], label: string): TriState {
  const s = lc(v);
  if (!s || ["unknown", "not checked", "?"].includes(s)) return "UNKNOWN";
  if (["yes", "y", "true", "allowed", "1"].includes(s)) return "YES";
  if (["no", "n", "false", "not allowed", "0"].includes(s)) return "NO";
  errs.push(`${label}: "${v}" should be Yes, No or Unknown`);
  return "UNKNOWN";
}

const DAY_NAMES = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
function parseDays(v: string | undefined, errs: string[]): number[] {
  const s = lc(v);
  if (!s || s === "any" || s === "all") return [];
  const out = new Set<number>();
  for (const part of s.split(/[,;/ ]+/).filter(Boolean)) {
    const i = DAY_NAMES.indexOf(part.slice(0, 3));
    if (i < 0) { errs.push(`Allowed posting days: "${part}" is not a weekday`); continue; }
    out.add(i);
  }
  return [...out].sort();
}

function parseIntOpt(v: string | undefined, errs: string[], label: string): number | null {
  const s = (v ?? "").replace(/[,\s]/g, "");
  if (!s) return null;
  const m = s.match(/^(\d+(?:\.\d+)?)([km])?$/i);
  if (!m) { errs.push(`${label}: "${v}" is not a number`); return null; }
  const n = Math.round(Number(m[1]) * (m[2]?.toLowerCase() === "k" ? 1000 : m[2]?.toLowerCase() === "m" ? 1_000_000 : 1));
  return n;
}

function parseDate(v: string | undefined, errs: string[], label: string): Date | null {
  const s = (v ?? "").trim();
  if (!s) return null;
  let d: Date;
  const us = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (us) d = new Date(Date.UTC(+us[3], +us[1] - 1, +us[2], 12));
  else if (/^\d{4}-\d{2}-\d{2}$/.test(s)) d = new Date(s + "T12:00:00Z");
  else d = new Date(s);
  if (isNaN(d.getTime())) { errs.push(`${label}: "${v}" is not a date`); return null; }
  return d;
}

/** Validate mapped rows against the database. Nothing is written. */
export async function validateRows(rows: MappedRow[], opts: { updateExisting: boolean }): Promise<RowResult[]> {
  if (rows.length > MAX_IMPORT_ROWS) throw new Error(`Import is limited to ${MAX_IMPORT_ROWS} rows at a time`);
  const s = await getSettings();
  const countries = await prisma.country.findMany();
  const states = await prisma.state.findMany();
  const defaultCountry = countries.find((c) => c.id === s.defaultCountryId) ?? countries.find((c) => c.code === "US");
  const seen = new Map<string, number>();
  const parsed: RowResult[] = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const errors: string[] = [];
    const warnings: string[] = [];
    const provided = new Set<ImportFieldKey>((Object.keys(r) as ImportFieldKey[]).filter((k) => (r[k] ?? "").trim() !== ""));
    const name = (r.name ?? "").trim();
    const url = (r.url ?? "").trim();
    if (!name) errors.push("Name is required");
    if (name.length > 300) errors.push("Name is longer than 300 characters");
    let normalizedUrl = "";
    if (!url) errors.push("Facebook URL is required");
    else {
      try { normalizedUrl = normalizeFacebookUrl(url); } catch (e) { errors.push(`Facebook URL: ${(e as Error).message}`); }
    }
    let type: "GROUP" | "PAGE" | null = null;
    const t = lc(r.type);
    if (t === "group" || t === "groups") type = "GROUP";
    else if (t === "page" || t === "pages") type = "PAGE";
    else if (t) errors.push(`Type: "${r.type}" should be Group or Page`);
    else if (normalizedUrl.includes("/groups/")) type = "GROUP";
    else if (normalizedUrl) errors.push("Type is required for URLs that are not /groups/ links (Group or Page)");

    let country = defaultCountry;
    if (r.country?.trim()) {
      country = countries.find((c) => lc(c.name) === lc(r.country) || lc(c.code) === lc(r.country) || (lc(r.country) === "usa" && c.code === "US"));
      if (!country) errors.push(`Country "${r.country}" is not in the database. Add it on the States screen first.`);
    }
    const stIn = lc(r.state);
    const state = country ? states.find((x) => x.countryId === country!.id && (lc(x.name) === stIn || lc(x.abbreviation ?? "") === stIn)) : undefined;
    if (!stIn) errors.push("State is required");
    else if (!state && country) errors.push(`State "${r.state}" is not in the database for ${country.name}. Add it on the States screen first.`);

    const fields: ParsedRow["fields"] = {
      memberCount: parseIntOpt(r.memberCount, errors, "Member count"),
      membershipStatus: parseMembership(r.membershipStatus, errors),
      joinApproval: parseApproval(r.joinApproval, errors, "Joining approval"),
      postApproval: parseApproval(r.postApproval, errors, "Posting approval"),
      businessPromotions: parseTri(r.businessPromotions, errors, "Business promotions"),
      affiliatePromotions: parseTri(r.affiliatePromotions, errors, "Affiliate promotions"),
      externalLinks: parseTri(r.externalLinks, errors, "External links"),
      imagePosts: parseTri(r.imagePosts, errors, "Image posts"),
      videoPosts: parseTri(r.videoPosts, errors, "Video posts"),
      allowedPostingDays: parseDays(r.allowedPostingDays, errors),
      minDaysBetweenPosts: parseIntOpt(r.minDaysBetweenPosts, errors, "Minimum days between posts"),
      postingFrequencyNote: r.postingFrequencyNote?.trim() || null,
      groupRules: r.groupRules?.trim() || null,
      lastVerifiedAt: parseDate(r.lastVerifiedAt, errors, "Last verified"),
      isFavorite: ["yes", "y", "true", "1", "★", "favorite"].includes(lc(r.isFavorite)),
      status: lc(r.status) === "archived" ? "ARCHIVED" : "ACTIVE",
      notes: r.notes?.trim() || null,
    };
    if (r.status && !["active", "archived"].includes(lc(r.status))) warnings.push(`Status "${r.status}" read as Active`);

    const res: RowResult = { row: i + 1, outcome: errors.length ? "error" : "new", name, url, errors, warnings };
    if (!errors.length && normalizedUrl) {
      const firstRow = seen.get(normalizedUrl);
      if (firstRow) {
        res.outcome = "duplicate-in-file";
        res.warnings.push(`Same Facebook URL as row ${firstRow} in this file`);
      } else {
        seen.set(normalizedUrl, i + 1);
        res.data = {
          name, url, normalizedUrl, type: type!, countryId: country!.id, stateId: state!.id, stateName: state!.name,
          countyName: r.county?.trim().replace(/\s+county$/i, "") || null, cityName: r.city?.trim() || null, categoryName: r.category?.trim() || null,
          provided, fields,
        };
      }
    }
    parsed.push(res);
  }

  // Duplicates against the database (one query).
  const urls = parsed.filter((p) => p.data).map((p) => p.data!.normalizedUrl);
  const existing = await prisma.opportunity.findMany({ where: { normalizedUrl: { in: urls } }, include: { city: true, county: true, category: true } });
  const byUrl = new Map(existing.map((e) => [e.normalizedUrl, e]));
  for (const p of parsed) {
    const e = p.data ? byUrl.get(p.data.normalizedUrl) : undefined;
    if (!e) continue;
    p.existingId = e.id;
    if (!opts.updateExisting) { p.outcome = "duplicate-existing"; p.warnings.push(`Already saved as "${e.name}" — will be skipped`); continue; }
    // Update only fields present in the file and different from the database.
    const changes: string[] = [];
    const d = p.data!;
    const label = (k: string) => IMPORT_FIELDS.find((f) => f.key === k)?.label ?? k;
    if (d.provided.has("name") && d.name !== e.name) changes.push(`${label("name")}: "${e.name}" → "${d.name}"`);
    if (d.provided.has("type") && d.type !== e.type) changes.push(`Type: ${e.type} → ${d.type}`);
    if (d.provided.has("state") && d.stateId !== e.stateId) changes.push(`State → ${d.stateName}`);
    if (d.provided.has("city") && lc(d.cityName ?? "") !== lc(e.city?.name)) changes.push(`City: ${e.city?.name ?? "—"} → ${d.cityName}`);
    if (d.provided.has("category") && lc(d.categoryName ?? "") !== lc(e.category?.name)) changes.push(`Category: ${e.category?.name ?? "—"} → ${d.categoryName}`);
    for (const k of Object.keys(d.fields) as (keyof ParsedRow["fields"])[]) {
      if (!d.provided.has(k as ImportFieldKey)) continue;
      const a = JSON.stringify(e[k as keyof typeof e] ?? null);
      const b = JSON.stringify(d.fields[k] ?? null);
      if (a !== b) changes.push(`${label(k)}: ${fmt(e[k as keyof typeof e])} → ${fmt(d.fields[k])}`);
    }
    p.changes = changes;
    p.outcome = changes.length ? "update" : "duplicate-existing";
    if (!changes.length) p.warnings.push("Already saved with the same values — nothing to change");
  }
  return parsed;
}

function fmt(v: unknown) {
  if (v === null || v === undefined || v === "") return "—";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (Array.isArray(v)) return v.length ? v.map((d) => DAY_NAMES[d as number] ?? d).join(",") : "—";
  const s = String(v);
  return s.length > 40 ? s.slice(0, 40) + "…" : s;
}

export type ImportSummary = { created: number; updated: number; skipped: number; errors: number; citiesCreated: number; countiesCreated: number; categoriesCreated: number; snapshotId: string };

/** Re-validates on the server, takes a safety snapshot, then imports in one transaction. */
export async function commitImport(rows: MappedRow[], opts: { updateExisting: boolean; filename: string }): Promise<{ summary: ImportSummary; results: RowResult[] }> {
  const results = await validateRows(rows, opts);
  const toCreate = results.filter((r) => r.outcome === "new");
  const toUpdate = results.filter((r) => r.outcome === "update");
  if (!toCreate.length && !toUpdate.length) throw new Error("Nothing to import: every row is a duplicate or has errors.");
  const snapshot = await createSnapshot("PRE_IMPORT", `Before importing ${opts.filename}`);
  const s = await getSettings();
  const stats = { citiesCreated: 0, countiesCreated: 0, categoriesCreated: 0 };

  await prisma.$transaction(async (tx) => {
    const countyCache = new Map<string, string>();
    const cityCache = new Map<string, { id: string; countyId: string | null }>();
    const catCache = new Map<string, string>();
    const county = async (stateId: string, name: string | null) => {
      if (!name) return null;
      const k = `${stateId}|${name.toLowerCase()}`;
      if (countyCache.has(k)) return countyCache.get(k)!;
      let c = await tx.county.findFirst({ where: { stateId, name: { equals: name, mode: "insensitive" } } });
      if (!c) { c = await tx.county.create({ data: { stateId, name } }); stats.countiesCreated++; }
      countyCache.set(k, c.id);
      return c.id;
    };
    const city = async (stateId: string, name: string | null, countyId: string | null) => {
      if (!name) return null;
      const k = `${stateId}|${countyId ?? ""}|${name.toLowerCase()}`;
      if (cityCache.has(k)) return cityCache.get(k)!;
      // Same name can exist in two counties of one state: prefer the row's county when it is known.
      let c = countyId ? await tx.city.findFirst({ where: { stateId, countyId, name: { equals: name, mode: "insensitive" } } }) : null;
      c ??= await tx.city.findFirst({ where: { stateId, name: { equals: name, mode: "insensitive" } }, orderBy: { placeType: "asc" } });
      if (!c) { c = await tx.city.create({ data: { stateId, name, countyId } }); stats.citiesCreated++; }
      else if (!c.countyId && countyId) c = await tx.city.update({ where: { id: c.id }, data: { countyId } });
      const v = { id: c.id, countyId: c.countyId };
      cityCache.set(k, v);
      return v;
    };
    const category = async (name: string | null) => {
      if (!name) return null;
      const k = name.toLowerCase();
      if (catCache.has(k)) return catCache.get(k)!;
      let c = await tx.category.findFirst({ where: { name: { equals: name, mode: "insensitive" } } });
      if (!c) { c = await tx.category.create({ data: { name } }); stats.categoriesCreated++; }
      catCache.set(k, c.id);
      return c.id;
    };

    for (const r of toCreate) {
      const d = r.data!;
      const countyId = await county(d.stateId, d.countyName);
      const c = await city(d.stateId, d.cityName, countyId);
      const nextEligibleAt = computeNextEligible({ lastPostedAt: null, minDaysBetweenPosts: d.fields.minDaysBetweenPosts, allowedPostingDays: d.fields.allowedPostingDays }, s.timeZone, s.defaultPostingIntervalDays);
      await tx.opportunity.create({
        data: {
          name: d.name, url: d.url, normalizedUrl: d.normalizedUrl, type: d.type, countryId: d.countryId, stateId: d.stateId,
          countyId: countyId ?? c?.countyId ?? null, cityId: c?.id ?? null, categoryId: await category(d.categoryName), ...d.fields, nextEligibleAt,
        },
      });
    }
    for (const r of toUpdate) {
      const d = r.data!;
      const data: Prisma.OpportunityUncheckedUpdateInput = {};
      if (d.provided.has("name")) data.name = d.name;
      if (d.provided.has("type")) data.type = d.type;
      if (d.provided.has("state")) { data.stateId = d.stateId; data.countryId = d.countryId; }
      if (d.provided.has("county")) data.countyId = await county(d.stateId, d.countyName);
      if (d.provided.has("city")) { const c = await city(d.stateId, d.cityName, (data.countyId as string) ?? null); data.cityId = c?.id ?? null; if (!d.provided.has("county")) data.countyId = c?.countyId ?? null; }
      if (d.provided.has("category")) data.categoryId = await category(d.categoryName);
      for (const k of Object.keys(d.fields) as (keyof ParsedRow["fields"])[]) if (d.provided.has(k as ImportFieldKey)) (data as Record<string, unknown>)[k] = d.fields[k];
      await tx.opportunity.update({ where: { id: r.existingId! }, data });
    }
    await logActivity(ACTIONS.IMPORT, "import", null,
      `Imported ${opts.filename}: ${toCreate.length} added, ${toUpdate.length} updated, ${results.length - toCreate.length - toUpdate.length} skipped`,
      { created: toCreate.length, updated: toUpdate.length, updatedIds: toUpdate.map((u) => u.existingId!), snapshotId: snapshot.id, ...stats }, tx);
  }, { timeout: 120_000, maxWait: 10_000 });

  return {
    summary: {
      created: toCreate.length, updated: toUpdate.length, skipped: results.filter((r) => r.outcome.startsWith("duplicate")).length,
      errors: results.filter((r) => r.outcome === "error").length, ...stats, snapshotId: snapshot.id,
    },
    results,
  };
}
