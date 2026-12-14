import { describe, expect, it, beforeAll } from "vitest";
import { gunzipSync, gzipSync } from "zlib";
import { prisma } from "@/lib/db";
import { createOpportunity, updateOpportunity, DuplicateError, OpportunityInput } from "@/lib/opportunities";
import { buildWhere, parseFilters } from "@/lib/opportunity-query";
import { createQueue, markQueueItem, updateHistoryStatus, similarRecent } from "@/lib/posting";
import { validateRows, commitImport } from "@/lib/import";
import { buildBackup, packBackup, verifyBackup, restoreBackup, createSnapshot } from "@/lib/backup";
import { rateLimit } from "@/lib/ratelimit";
import { runAi, buildPrompt } from "@/lib/ai";
import { publishToPage } from "@/lib/meta";
import { dashboardStats } from "@/lib/dashboard";
import { ids, testUrl } from "./helpers";

const base = (o: Partial<Record<string, unknown>>) => OpportunityInput.parse({ name: "[TEST] Group", url: testUrl(), type: "GROUP", ...o });
const TZ = "America/Detroit";

describe("Opportunities, approvals and Down & Dirty", () => {
  let g: Awaited<ReturnType<typeof ids>>;
  beforeAll(async () => { g = await ids(); });

  it("creates with unknown defaults (nothing assumed)", async () => {
    const o = await createOpportunity(base({ stateId: g.mi.id, cityId: g.grayling.id }));
    expect(o.joinApproval).toBe("NOT_CHECKED");
    expect(o.postApproval).toBe("NOT_CHECKED");
    expect(o.businessPromotions).toBe("UNKNOWN");
    expect(o.memberCount).toBeNull();
    expect(o.countyId).toBe(g.grayling.countyId); // county taken from the city
    expect(o.countryId).toBe(g.mi.countryId);
  });

  it("prevents duplicate URLs including equivalent variations", async () => {
    const url = testUrl();
    await createOpportunity(base({ url, stateId: g.mi.id }));
    const variant = url.replace("https://www.", "http://m.") + "/about?ref=x";
    await expect(createOpportunity(base({ url: variant, stateId: g.mi.id }))).rejects.toBeInstanceOf(DuplicateError);
  });

  it("rejects a city from another state", async () => {
    await expect(createOpportunity(base({ stateId: g.oh.id, cityId: g.grayling.id }))).rejects.toThrow(/not in the selected state/);
  });

  it("Down & Dirty requires BOTH approvals confirmed as no approval", async () => {
    const yes = await createOpportunity(base({ name: "[TEST] DD yes", stateId: g.mi.id, joinApproval: "NO_APPROVAL", postApproval: "NO_APPROVAL" }));
    const half = await createOpportunity(base({ name: "[TEST] DD half", stateId: g.mi.id, joinApproval: "NO_APPROVAL", postApproval: "NOT_CHECKED" }));
    const req = await createOpportunity(base({ name: "[TEST] DD req", stateId: g.mi.id, joinApproval: "NO_APPROVAL", postApproval: "APPROVAL_REQUIRED" }));
    const page = await createOpportunity(base({ name: "[TEST] DD page", url: testUrl("page"), type: "PAGE", stateId: g.mi.id, joinApproval: "NO_APPROVAL", postApproval: "NO_APPROVAL" }));
    const found = await prisma.opportunity.findMany({ where: buildWhere(parseFilters({ downDirty: "1" }), TZ), select: { id: true } });
    const set = new Set(found.map((f) => f.id));
    expect(set.has(yes.id)).toBe(true);
    expect(set.has(half.id)).toBe(false);
    expect(set.has(req.id)).toBe(false);
    expect(set.has(page.id)).toBe(false);
    // Additional filters: joined + promotion confirmed
    await updateOpportunity(yes.id, base({ url: yes.url, stateId: g.mi.id, name: yes.name, joinApproval: "NO_APPROVAL", postApproval: "NO_APPROVAL", membershipStatus: "JOINED", businessPromotions: "YES" }));
    const strict = await prisma.opportunity.findMany({ where: buildWhere(parseFilters({ downDirty: "1", joined: "1", promo: "businessPromotions" }), TZ) });
    expect(strict.map((s) => s.id)).toEqual([yes.id]);
  });

  it("logs approval and membership changes", async () => {
    const o = await createOpportunity(base({ stateId: g.mi.id }));
    await updateOpportunity(o.id, base({ url: o.url, name: o.name, stateId: g.mi.id, joinApproval: "APPROVAL_REQUIRED", membershipStatus: "REQUEST_PENDING" }));
    const logs = await prisma.activityLog.findMany({ where: { entityId: o.id } });
    expect(logs.map((l) => l.action)).toEqual(expect.arrayContaining(["opportunity.added", "approval.changed", "membership.changed"]));
  });

  it("searches across name, notes, city and campaign", async () => {
    const o = await createOpportunity(base({ name: "[TEST] Searchable Zebra", stateId: g.mi.id, cityId: g.grayling.id, notes: "uniquenote-quartz" }));
    const c = await prisma.campaign.create({ data: { name: "[TEST] Campaign Walrus" } });
    await prisma.campaignOpportunity.create({ data: { campaignId: c.id, opportunityId: o.id } });
    for (const q of ["zebra", "uniquenote-quartz", "walrus"]) {
      const r = await prisma.opportunity.findMany({ where: buildWhere(parseFilters({ q }), TZ) });
      expect(r.map((x) => x.id)).toContain(o.id);
    }
  });
});

describe("Posting queue and history", () => {
  it("builds localized content, records only confirmed posts, and updates eligibility", async () => {
    const g = await ids();
    const o = await createOpportunity(base({ name: "[TEST] Queue group", stateId: g.mi.id, cityId: g.grayling.id, minDaysBetweenPosts: 3 }));
    const brand = await prisma.brand.findFirstOrThrow({ where: { name: "MK Enterprise" } });
    const campaign = await prisma.campaign.create({ data: { name: "[TEST] Queue campaign", brandId: brand.id, website: "https://mk.example", offer: "a free consult" } });
    await prisma.campaignOpportunity.create({ data: { campaignId: campaign.id, opportunityId: o.id } });
    const post = await prisma.post.create({ data: { title: "[TEST] tpl", isTemplate: true, body: "Hey {{city}} ({{county}} County, {{state}})! {{offer}} at {{website}}. Price: {{price}}" } });

    const q = await createQueue({ postId: post.id, serviceAdId: null, campaignId: campaign.id, campaignOnly: true, stateIds: [], cityIds: [], nicheIds: [], type: "", downDirty: false, favorites: false, promoApproved: false, eligibleToday: false, joinedOnly: false, opportunityIds: [] });
    const items = await prisma.postingQueueItem.findMany({ where: { queueId: q.id } });
    expect(items).toHaveLength(1);
    expect(items[0].renderedContent).toBe("Hey Grayling (Crawford County, Michigan)! a free consult at https://mk.example. Price: {{price}}");
    expect(items[0].status).toBe("READY_TO_POST");

    // Building/opening/copying records nothing.
    expect(await prisma.postingHistory.count({ where: { opportunityId: o.id } })).toBe(0);
    expect((await prisma.opportunity.findUniqueOrThrow({ where: { id: o.id } })).totalPosts).toBe(0);

    await markQueueItem(items[0].id, { status: "PENDING_APPROVAL" });
    let after = await prisma.opportunity.findUniqueOrThrow({ where: { id: o.id } });
    expect(after.totalPosts).toBe(0);
    expect(after.lastPostedAt).toBeNull();

    const h = await prisma.postingHistory.findFirstOrThrow({ where: { opportunityId: o.id } });
    expect(h.status).toBe("PENDING_APPROVAL");
    expect(h.brandId).toBe(brand.id);
    expect(h.cityName).toBe("Grayling");

    await updateHistoryStatus(h.id, "POSTED", "Admin approved");
    after = await prisma.opportunity.findUniqueOrThrow({ where: { id: o.id } });
    expect(after.totalPosts).toBe(1);
    expect(after.lastPostedAt?.getTime()).toBe(h.occurredAt.getTime());
    const days = Math.round((after.nextEligibleAt!.getTime() - after.lastPostedAt!.getTime()) / 86400000);
    expect(days).toBeGreaterThanOrEqual(2);
    expect(days).toBeLessThanOrEqual(3);
    const updatedH = await prisma.postingHistory.findUniqueOrThrow({ where: { id: h.id } });
    expect(updatedH.notes).toMatch(/Pending approval → Posted — Admin approved/);

    // Similar-content warning for the same group
    const sim = await similarRecent(o.id, items[0].renderedContent);
    expect(sim.length).toBe(1);
    expect(sim[0].score).toBe(1);

    // A second queue item for the same content cannot be marked posted twice
    await expect(markQueueItem(items[0].id, { status: "POSTED" })).rejects.toThrow(/already marked as posted/);
  });

  it("excludes archived opportunities and honours 'eligible today'", async () => {
    const g = await ids();
    const fresh = await createOpportunity(base({ name: "[TEST] fresh", stateId: g.oh.id }));
    const archived = await createOpportunity(base({ name: "[TEST] archived", stateId: g.oh.id }));
    await prisma.opportunity.update({ where: { id: archived.id }, data: { status: "ARCHIVED" } });
    const recent = await createOpportunity(base({ name: "[TEST] recent", stateId: g.oh.id }));
    await prisma.opportunity.update({ where: { id: recent.id }, data: { lastPostedAt: new Date(), nextEligibleAt: new Date(Date.now() + 5 * 86400000) } });
    const post = await prisma.post.create({ data: { title: "[TEST] p", body: "Hello {{state}}" } });
    const q = await createQueue({ postId: post.id, serviceAdId: null, campaignId: null, campaignOnly: false, stateIds: [g.oh.id], cityIds: [], nicheIds: [], type: "", downDirty: false, favorites: false, promoApproved: false, eligibleToday: true, joinedOnly: false, opportunityIds: [] });
    const ids2 = (await prisma.postingQueueItem.findMany({ where: { queueId: q.id } })).map((i) => i.opportunityId);
    expect(ids2).toContain(fresh.id);
    expect(ids2).not.toContain(archived.id);
    expect(ids2).not.toContain(recent.id);
  });

  it("dashboard statistics come from records", async () => {
    const s = await dashboardStats(TZ);
    const posted = await prisma.postingHistory.count({ where: { status: "POSTED" } });
    expect(s.postedMonth).toBe(posted);
    expect(s.total).toBe(await prisma.opportunity.count({ where: { status: "ACTIVE" } }));
    expect(s.states).toBe(51);
  });
});

describe("CSV import", () => {
  it("validates, detects duplicates, never invents data, and imports after confirmation", async () => {
    const existing = await prisma.opportunity.findFirstOrThrow({ where: { name: "[TEST] Queue group" } });
    const rows = [
      { name: "[TEST] Import A", url: testUrl(), state: "MI", city: "Roscommon", county: "Roscommon County", postApproval: "No approval", joinApproval: "none", memberCount: "1,234" },
      { name: "[TEST] Import B", url: testUrl("page"), type: "Page", state: "Michigan" },
      { name: "[TEST] dup in DB", url: existing.url.replace("www.", "m."), state: "MI" },
      { name: "[TEST] bad state", url: testUrl(), state: "Narnia" },
      { name: "", url: "https://example.com/x", state: "MI" },
      { name: "[TEST] bad approval", url: testUrl(), state: "MI", postApproval: "maybe" },
    ];
    rows.push({ name: "[TEST] dup in file", url: rows[0].url + "/about", state: "MI" } as never);
    const v = await validateRows(rows, { updateExisting: false });
    expect(v.map((r) => r.outcome)).toEqual(["new", "new", "duplicate-existing", "error", "error", "error", "duplicate-in-file"]);
    expect(v[3].errors.join()).toMatch(/Narnia/);
    expect(v[5].errors.join()).toMatch(/Posting approval/);

    const before = await prisma.opportunity.count();
    const { summary } = await commitImport(rows, { updateExisting: false, filename: "test.csv" });
    expect(summary).toMatchObject({ created: 2, updated: 0, errors: 3, skipped: 2, citiesCreated: 1 });
    expect(await prisma.opportunity.count()).toBe(before + 2);
    const a = await prisma.opportunity.findFirstOrThrow({ where: { name: "[TEST] Import A" }, include: { city: true, county: true } });
    expect(a.city?.name).toBe("Roscommon");
    expect(a.county?.name).toBe("Roscommon");
    expect(a.memberCount).toBe(1234);
    expect(a.postApproval).toBe("NO_APPROVAL");
    const b = await prisma.opportunity.findFirstOrThrow({ where: { name: "[TEST] Import B" } });
    expect(b.memberCount).toBeNull();              // missing stays empty
    expect(b.joinApproval).toBe("NOT_CHECKED");    // missing stays unknown
    expect(b.businessPromotions).toBe("UNKNOWN");
    expect(await prisma.backupRecord.count({ where: { id: summary.snapshotId, kind: "PRE_IMPORT" } })).toBe(1);
  });

  it("update mode lists every change and only touches provided fields", async () => {
    const a = await prisma.opportunity.findFirstOrThrow({ where: { name: "[TEST] Import A" } });
    const v = await validateRows([{ name: a.name, url: a.url, state: "MI", memberCount: "2000" }], { updateExisting: true });
    expect(v[0].outcome).toBe("update");
    expect(v[0].changes).toEqual(["Member or follower count: 1234 → 2000"]);
    await commitImport([{ name: a.name, url: a.url, state: "MI", memberCount: "2000" }], { updateExisting: true, filename: "u.csv" });
    const after = await prisma.opportunity.findUniqueOrThrow({ where: { id: a.id } });
    expect(after.memberCount).toBe(2000);
    expect(after.postApproval).toBe("NO_APPROVAL"); // untouched
  });
});

describe("Backups", () => {
  it("round-trips the full database and verifies integrity", async () => {
    // add an image so bytes are covered
    const png = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
    const brand = await prisma.brand.findFirstOrThrow({ where: { name: "Cherry Buzz" } });
    const m = await prisma.mediaAsset.create({ data: { filename: "t.png", mimeType: "image/png", sizeBytes: png.length, sha256: "x", data: png, brandId: brand.id } });
    await prisma.brand.update({ where: { id: brand.id }, data: { logoId: m.id } });
    await prisma.serviceAd.updateMany({ where: { name: "Smartest Employee" }, data: { description: "[TEST] desc" } });

    const env = await buildBackup();
    const file = packBackup(env);
    const v = verifyBackup(file);
    expect(v.ok).toBe(true);
    const countsBefore = env.counts;

    // Change data, then restore
    await prisma.opportunity.deleteMany({ where: { name: "[TEST] Import B" } });
    await prisma.state.create({ data: { name: "[TEST] Temporary", countryId: (await ids()).mi.countryId } });
    const userBefore = await prisma.user.findFirstOrThrow();
    const r = await restoreBackup((v as { envelope: typeof env }).envelope, "test");
    const after = await buildBackup();
    for (const [k, n] of Object.entries(countsBefore)) {
      if (k === "ActivityLog") continue; // restore adds a "backup restored" entry
      expect([k, after.counts[k]]).toEqual([k, n]);
    }
    expect(after.counts.ActivityLog).toBe(countsBefore.ActivityLog + 1);
    expect(await prisma.opportunity.count({ where: { name: "[TEST] Import B" } })).toBe(1);
    expect(await prisma.state.count({ where: { name: "[TEST] Temporary" } })).toBe(0);
    const restoredMedia = await prisma.mediaAsset.findUniqueOrThrow({ where: { id: m.id } });
    expect(Buffer.from(restoredMedia.data).equals(png)).toBe(true);
    expect(restoredMedia.brandId).toBe(brand.id);
    expect((await prisma.brand.findUniqueOrThrow({ where: { id: brand.id } })).logoId).toBe(m.id);
    expect(Number((await prisma.serviceAd.findFirstOrThrow({ where: { name: "Smartest Employee" } })).price)).toBe(99);
    // Owner login untouched; safety snapshot exists
    expect((await prisma.user.findFirstOrThrow()).passwordHash).toBe(userBefore.passwordHash);
    expect(await prisma.backupRecord.count({ where: { id: r.safetyId, kind: "PRE_RESTORE" } })).toBe(1);
  });

  it("rejects tampered, truncated or foreign files", async () => {
    const env = await buildBackup();
    const json = JSON.parse(gunzipSync(packBackup(env)).toString());
    json.tables.Opportunity[0].name = "tampered";
    expect(verifyBackup(gzipSync(Buffer.from(JSON.stringify(json))))).toMatchObject({ ok: false, error: expect.stringMatching(/Checksum/) });
    const j2 = JSON.parse(gunzipSync(packBackup(env)).toString());
    j2.tables.Opportunity.pop();
    expect(verifyBackup(Buffer.from(JSON.stringify(j2)))).toMatchObject({ ok: false, error: expect.stringMatching(/count mismatch/) });
    expect(verifyBackup(Buffer.from("{\"hello\":1}"))).toMatchObject({ ok: false });
    expect(verifyBackup(Buffer.from([0x1f, 0x8b, 1, 2, 3]))).toMatchObject({ ok: false });
  });

  it("snapshots are pruned to the configured number", async () => {
    const ownerId = process.env.CITY_REACH_TEST_OWNER!;
    await prisma.appSetting.upsert({ where: { ownerId_key: { ownerId, key: "keepBackupSnapshots" } }, create: { ownerId, key: "keepBackupSnapshots", value: 2 }, update: { value: 2 } });
    for (let i = 0; i < 3; i++) await createSnapshot("MANUAL");
    expect(await prisma.backupRecord.count({ where: { NOT: { data: null } } })).toBe(2);
    await prisma.appSetting.update({ where: { ownerId_key: { ownerId, key: "keepBackupSnapshots" } }, data: { value: 10 } });
  });
});

describe("Security and integrations", () => {
  it("rate limiter blocks after the limit", async () => {
    const key = `test:${Date.now()}`;
    const results = [];
    for (let i = 0; i < 6; i++) results.push(await rateLimit(key, 5, 60));
    expect(results).toEqual([true, true, true, true, true, false]);
  });

  it("AI provider calls use the server key and keep the no-invention rules", async () => {
    let captured: { url: string; init: RequestInit } | null = null;
    const fake = (async (url: string, init: RequestInit) => { captured = { url, init }; return new Response(JSON.stringify({ content: [{ type: "text", text: "Shorter post" }] }), { status: 200 }); }) as unknown as typeof fetch;
    const out = await runAi({ provider: "anthropic", apiKey: "sk-test", model: "m" }, buildPrompt("shorter", "Hi {{city}}", { city: "Grayling" }), fake);
    expect(out).toBe("Shorter post");
    expect(captured!.url).toBe("https://api.anthropic.com/v1/messages");
    const body = JSON.parse(String(captured!.init.body));
    expect(body.system).toMatch(/Never invent facts/);
    expect(body.messages[0].content).toMatch(/Hi \{\{city\}\}/);
    expect((captured!.init.headers as Record<string, string>)["x-api-key"]).toBe("sk-test");
  });

  it("Meta publishing targets the page feed endpoint and surfaces API errors", async () => {
    process.env.META_PAGE_TOKENS = JSON.stringify({ "123456": "tok" });
    const ok = (async () => new Response(JSON.stringify({ id: "123456_789" }), { status: 200 })) as unknown as typeof fetch;
    expect(await publishToPage("123456", "Hello", null, ok)).toEqual({ id: "123456_789", url: "https://www.facebook.com/123456/posts/789" });
    const bad = (async () => new Response(JSON.stringify({ error: { message: "Invalid token" } }), { status: 400 })) as unknown as typeof fetch;
    await expect(publishToPage("123456", "Hello", null, bad)).rejects.toThrow(/Invalid token/);
    await expect(publishToPage("999", "Hello", null, ok)).rejects.toThrow(/No page access token/);
  });
});
