import "server-only";
import { prisma } from "./db";

export type CampaignStats = { posted: number; pendingApproval: number; queued: number; rejected: number; skipped: number; failed: number; opportunities: number; reached: number };

/** Statistics come only from recorded history and open queue items. */
export async function campaignStats(ids: string[]): Promise<Map<string, CampaignStats>> {
  const out = new Map<string, CampaignStats>();
  if (!ids.length) return out;
  for (const id of ids) out.set(id, { posted: 0, pendingApproval: 0, queued: 0, rejected: 0, skipped: 0, failed: 0, opportunities: 0, reached: 0 });
  const [hist, queued, opps, reached] = await Promise.all([
    prisma.postingHistory.groupBy({ by: ["campaignId", "status"], where: { campaignId: { in: ids } }, _count: true }),
    prisma.postingQueueItem.groupBy({ by: ["queueId"], where: { status: "READY_TO_POST", queue: { campaignId: { in: ids }, status: "OPEN" } }, _count: true }),
    prisma.campaignOpportunity.groupBy({ by: ["campaignId"], where: { campaignId: { in: ids } }, _count: true }),
    prisma.postingHistory.findMany({ where: { campaignId: { in: ids }, status: "POSTED" }, distinct: ["campaignId", "opportunityId"], select: { campaignId: true } }),
  ]);
  for (const h of hist) {
    const s = out.get(h.campaignId!)!;
    if (h.status === "POSTED") s.posted += h._count;
    else if (h.status === "PENDING_APPROVAL") s.pendingApproval += h._count;
    else if (h.status === "REJECTED") s.rejected += h._count;
    else if (h.status === "SKIPPED") s.skipped += h._count;
    else if (h.status === "FAILED") s.failed += h._count;
  }
  if (queued.length) {
    const qs = await prisma.postingQueue.findMany({ where: { id: { in: queued.map((q) => q.queueId) } }, select: { id: true, campaignId: true } });
    const byQ = new Map(qs.map((q) => [q.id, q.campaignId]));
    for (const q of queued) { const c = byQ.get(q.queueId); if (c) out.get(c)!.queued += q._count; }
  }
  for (const o of opps) out.get(o.campaignId)!.opportunities = o._count;
  for (const r of reached) out.get(r.campaignId!)!.reached += 1;
  return out;
}
