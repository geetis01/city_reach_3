import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { PageHeader } from "@/components/ui/page-header";
import { LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Table, Th, Td, Tr, Empty } from "@/components/ui/table";
import { fmtDateTime } from "@/lib/format";
import { eligibleTodayWhere, DOWN_AND_DIRTY_WHERE } from "@/lib/opportunity-query";

export const metadata = { title: "Posting Center" };

export default async function PostingCenterPage() {
  const s = await getSettings();
  const [queues, closed, ddToday, favToday, allToday] = await Promise.all([
    prisma.postingQueue.findMany({ where: { status: "OPEN" }, orderBy: { updatedAt: "desc" }, include: { campaign: true } }),
    prisma.postingQueue.findMany({ where: { status: "CLOSED" }, orderBy: { updatedAt: "desc" }, take: 15, include: { campaign: true } }),
    prisma.opportunity.count({ where: { status: "ACTIVE", ...DOWN_AND_DIRTY_WHERE, ...eligibleTodayWhere(s.timeZone) } }),
    prisma.opportunity.count({ where: { status: "ACTIVE", isFavorite: true, ...eligibleTodayWhere(s.timeZone) } }),
    prisma.opportunity.count({ where: { status: "ACTIVE", ...eligibleTodayWhere(s.timeZone) } }),
  ]);
  const ids = [...queues, ...closed].map((q) => q.id);
  const counts = await prisma.postingQueueItem.groupBy({ by: ["queueId", "status"], where: { queueId: { in: ids } }, _count: true });
  const by = new Map<string, Record<string, number>>();
  for (const c of counts) { const m = by.get(c.queueId) ?? {}; m[c.status] = c._count; by.set(c.queueId, m); }
  const row = (q: (typeof queues)[number]) => {
    const m = by.get(q.id) ?? {};
    const total = Object.values(m).reduce((a, b) => a + b, 0);
    const done = total - (m.READY_TO_POST ?? 0);
    return (
      <Tr key={q.id}>
        <Td><Link className="font-medium hover:text-accent" href={`/posting-center/${q.id}`}>{q.name}</Link><div className="text-xs text-muted">{q.campaign?.name ?? "No campaign"}</div></Td>
        <Td className="min-w-40"><div className="h-1.5 rounded-full bg-surface-2"><div className="h-1.5 rounded-full bg-accent" style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div><div className="mt-0.5 text-[11px] text-muted tabular">{done} of {total} handled</div></Td>
        <Td className="text-right tabular text-emerald-600 dark:text-emerald-400">{m.POSTED ?? 0}</Td>
        <Td className="text-right tabular text-amber-600 dark:text-amber-300">{m.PENDING_APPROVAL ?? 0}</Td>
        <Td className="text-right tabular text-red-500">{m.REJECTED ?? 0}</Td>
        <Td className="text-right tabular text-muted">{m.SKIPPED ?? 0}</Td>
        <Td className="text-xs text-muted whitespace-nowrap">{fmtDateTime(q.updatedAt, s.timeZone)}</Td>
      </Tr>
    );
  };
  const quick = (label: string, n: number, href: string) => (
    <Link href={href} className="rounded-lg border border-border bg-surface p-4 hover:border-accent">
      <div className="text-xs text-muted">{label}</div><div className="text-2xl font-semibold tabular">{n}</div><div className="mt-1 text-xs text-accent">Start session →</div>
    </Link>
  );
  return (
    <>
      <PageHeader title="Posting Center" description="Your daily workspace. Open each group on Facebook, paste the prepared post, then confirm what happened. Nothing is marked as posted until you confirm it."
        actions={<LinkButton href="/posting-center/new">New posting session</LinkButton>} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        {quick("Down & Dirty eligible today", ddToday, "/posting-center/new?source=downDirty&eligible=1")}
        {quick("Favorites eligible today", favToday, "/posting-center/new?favorites=1&eligible=1")}
        {quick("All opportunities eligible today", allToday, "/posting-center/new?eligible=1")}
      </div>
      <Card className="mb-4">
        <CardHeader title="Open sessions" />
        {queues.length ? <Table><thead><tr><Th>Session</Th><Th>Progress</Th><Th className="text-right">Posted</Th><Th className="text-right">Pending</Th><Th className="text-right">Rejected</Th><Th className="text-right">Skipped</Th><Th>Updated</Th></tr></thead><tbody>{queues.map(row)}</tbody></Table>
          : <Empty>No open sessions. Start one to build a posting queue.</Empty>}
      </Card>
      {closed.length ? (
        <Card>
          <CardHeader title="Recently closed" />
          <Table><thead><tr><Th>Session</Th><Th>Progress</Th><Th className="text-right">Posted</Th><Th className="text-right">Pending</Th><Th className="text-right">Rejected</Th><Th className="text-right">Skipped</Th><Th>Updated</Th></tr></thead><tbody>{closed.map(row)}</tbody></Table>
        </Card>
      ) : null}
    </>
  );
}
