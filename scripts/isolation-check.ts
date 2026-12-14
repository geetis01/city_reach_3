/**
 * Member data isolation check. Run against an EMPTY test database only (it creates and checks test rows):
 *   DATABASE_URL=<test database> npm run test:isolation
 */
import { prisma, rawPrisma, runAsOwner, runUnscoped } from "@/lib/db";

let failures = 0;
const check = (name: string, cond: boolean) => { console.log(`${cond ? "PASS" : "FAIL"}  ${name}`); if (!cond) failures++; };
const rejects = async (name: string, p: () => Promise<unknown>) => { try { await p(); check(name, false); } catch { check(name, true); } };

async function main() {
  const mi = await rawPrisma.state.findFirstOrThrow({ where: { name: "Michigan" } });
  // Remove test members from an earlier run, with everything they own.
  const old = await rawPrisma.user.findMany({ where: { username: { in: ["alice", "bob"] } }, select: { id: true } });
  await rawPrisma.opportunity.deleteMany({ where: { ownerId: null, name: "Master entry" } });
  if (old.length) {
    const where = { ownerId: { in: old.map((u) => u.id) } };
    await rawPrisma.postingQueue.deleteMany({ where }); await rawPrisma.postingHistory.deleteMany({ where });
    await rawPrisma.campaign.deleteMany({ where }); await rawPrisma.post.deleteMany({ where });
    await rawPrisma.serviceAd.deleteMany({ where }); await rawPrisma.opportunity.deleteMany({ where });
    await rawPrisma.region.deleteMany({ where }); await rawPrisma.filterPreset.deleteMany({ where });
    await rawPrisma.appSetting.deleteMany({ where }); await rawPrisma.activityLog.deleteMany({ where });
    await rawPrisma.backupRecord.deleteMany({ where }); await rawPrisma.brand.deleteMany({ where });
    await rawPrisma.mediaAsset.deleteMany({ where }); await rawPrisma.niche.deleteMany({ where });
    await rawPrisma.user.deleteMany({ where: { id: { in: old.map((u) => u.id) } } });
  }
  const a = await rawPrisma.user.create({ data: { username: "alice", email: "a@x.com", passwordHash: "x", emailVerifiedAt: new Date() } });
  const b = await rawPrisma.user.create({ data: { username: "bob", email: "b@x.com", passwordHash: "x", emailVerifiedAt: new Date() } });
  const url = "https://www.facebook.com/groups/samegroup";
  const base = { name: "G", url, normalizedUrl: "facebook.com/groups/samegroup", type: "GROUP" as const, countryId: mi.countryId, stateId: mi.id };

  const oa = await runAsOwner(a.id, () => prisma.opportunity.create({ data: { ...base, name: "Alice group" } }));
  check("create sets ownerId", oa.ownerId === a.id);
  const ob = await runAsOwner(b.id, () => prisma.opportunity.create({ data: { ...base, name: "Bob group" } }));
  check("same Facebook URL allowed for two members", ob.ownerId === b.id);
  const brandA = await runAsOwner(a.id, () => prisma.brand.create({ data: { name: "Acme" } }));
  await runAsOwner(b.id, () => prisma.brand.create({ data: { name: "Acme" } }));
  check("same brand name allowed for two members", true);

  const listB = await runAsOwner(b.id, () => prisma.opportunity.findMany());
  check("Bob sees only his opportunity", listB.length === 1 && listB[0].id === ob.id);
  check("Bob findUnique on Alice's id returns null", (await runAsOwner(b.id, () => prisma.opportunity.findUnique({ where: { id: oa.id } }))) === null);
  await rejects("Bob cannot update Alice's opportunity", () => runAsOwner(b.id, () => prisma.opportunity.update({ where: { id: oa.id }, data: { name: "hacked" } })));
  const um = await runAsOwner(b.id, () => prisma.opportunity.updateMany({ where: { id: oa.id }, data: { name: "hacked" } }));
  check("Bob updateMany on Alice's id changes 0 rows", um.count === 0);
  check("Bob count is 1", (await runAsOwner(b.id, () => prisma.opportunity.count())) === 1);
  const gb = await runAsOwner(b.id, () => prisma.opportunity.groupBy({ by: ["type"], _count: true }));
  check("Bob groupBy counts only his rows", gb.length === 1 && gb[0]._count === 1);

  // Cross-references
  await rejects("Bob cannot make a post using Alice's brand", () => runAsOwner(b.id, () => prisma.post.create({ data: { title: "t", body: "b", brandId: brandA.id } })));
  const campB = await runAsOwner(b.id, () => prisma.campaign.create({ data: { name: "Bob camp" } }));
  await rejects("Bob cannot add Alice's group to his campaign", () => runAsOwner(b.id, () => prisma.campaignOpportunity.createMany({ data: [{ campaignId: campB.id, opportunityId: oa.id }] })));
  await runAsOwner(b.id, () => prisma.campaignOpportunity.createMany({ data: [{ campaignId: campB.id, opportunityId: ob.id }] }));
  check("Bob can add his own group to his campaign", true);
  check("Alice cannot see Bob's campaign links", (await runAsOwner(a.id, () => prisma.campaignOpportunity.count())) === 0);
  const qB = await runAsOwner(b.id, () => prisma.postingQueue.create({ data: { name: "q" } }));
  const itemB = await runAsOwner(b.id, () => prisma.postingQueueItem.create({ data: { queueId: qB.id, opportunityId: ob.id, position: 0, renderedContent: "x" } }));
  check("Alice cannot read Bob's queue item", (await runAsOwner(a.id, () => prisma.postingQueueItem.findUnique({ where: { id: itemB.id } }))) === null);
  await rejects("Alice cannot update Bob's queue item", () => runAsOwner(a.id, () => prisma.postingQueueItem.update({ where: { id: itemB.id }, data: { status: "POSTED" } })));

  // Transactions keep the scope
  const txCount = await runAsOwner(a.id, () => prisma.$transaction(async (tx) => tx.opportunity.count()));
  check("interactive transaction is scoped", txCount === 1);
  const arr = await runAsOwner(a.id, () => prisma.$transaction([prisma.opportunity.count(), prisma.brand.count()]));
  check("array transaction is scoped", arr[0] === 1 && arr[1] === 1);

  // Settings
  await runAsOwner(a.id, () => prisma.appSetting.upsert({ where: { ownerId_key: { ownerId: a.id, key: "theme" } }, create: { ownerId: a.id, key: "theme", value: "light" }, update: { value: "light" } }));
  check("Bob sees no settings of Alice", (await runAsOwner(b.id, () => prisma.appSetting.count())) === 0);

  // Master List rows are invisible to the scoped client
  await rawPrisma.opportunity.create({ data: { ...base, name: "Master entry", ownerId: null } });
  check("master row not in member list", (await runAsOwner(a.id, () => prisma.opportunity.count())) === 1);
  await rejects("second master row with same URL is refused", () => rawPrisma.opportunity.create({ data: { ...base, name: "dup", ownerId: null } }));

  // Niches: shared ones visible to all, private ones only to their owner
  const sharedNiche = await rawPrisma.niche.findFirstOrThrow({ where: { ownerId: null } });
  const nicheA = await runAsOwner(a.id, () => prisma.niche.create({ data: { name: "Alice niche" } }));
  check("private niche gets owner", nicheA.ownerId === a.id);
  const sharedCount = await rawPrisma.niche.count({ where: { ownerId: null } });
  check("Bob sees shared niches only", (await runAsOwner(b.id, () => prisma.niche.count())) === sharedCount);
  check("Alice sees shared + her own", (await runAsOwner(a.id, () => prisma.niche.count())) === sharedCount + 1);
  check("Bob findUnique on Alice's niche returns null", (await runAsOwner(b.id, () => prisma.niche.findUnique({ where: { id: nicheA.id } }))) === null);
  check("Bob findUnique on a shared niche works", (await runAsOwner(b.id, () => prisma.niche.findUnique({ where: { id: sharedNiche.id } })))?.id === sharedNiche.id);
  await rejects("Bob cannot rename a shared niche", () => runAsOwner(b.id, () => prisma.niche.update({ where: { id: sharedNiche.id }, data: { name: "x" } })));
  await runAsOwner(b.id, () => prisma.opportunityNiche.create({ data: { opportunityId: ob.id, nicheId: sharedNiche.id } }));
  check("Bob can tag his group with a shared niche", true);
  await rejects("Bob cannot tag with Alice's private niche", () => runAsOwner(b.id, () => prisma.opportunityNiche.create({ data: { opportunityId: ob.id, nicheId: nicheA.id } })));
  await rejects("Alice cannot tag Bob's group", () => runAsOwner(a.id, () => prisma.opportunityNiche.create({ data: { opportunityId: ob.id, nicheId: nicheA.id } })));
  check("Alice cannot see Bob's niche tags", (await runAsOwner(a.id, () => prisma.opportunityNiche.count())) === 0);

  // No member = refuse
  await rejects("query without a member is refused", () => prisma.opportunity.findMany());
  check("unscoped admin sees all", (await runUnscoped(() => prisma.opportunity.count())) === (await rawPrisma.opportunity.count()));
  check("shared tables unaffected", (await runAsOwner(a.id, () => prisma.state.count())) === (await rawPrisma.state.count()));

  console.log(failures ? `\n${failures} FAILED` : "\nALL PASSED");
  await rawPrisma.$disconnect();
  process.exit(failures ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
