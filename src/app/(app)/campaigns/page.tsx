import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { campaignStats } from "@/lib/campaign-stats";
import { PageHeader } from "@/components/ui/page-header";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, Th, Td, Tr, Empty } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { CAMPAIGN_STATUS } from "@/lib/labels";
import { fmtDate } from "@/lib/format";
import { addDaysToKey, dateKeyInZone, startOfDayInZone } from "@/lib/eligibility";

export const metadata = { title: "Campaign Manager" };

export default async function CampaignsPage({ searchParams }: { searchParams: Promise<{ view?: string; month?: string; status?: string }> }) {
  const sp = await searchParams;
  const s = await getSettings();
  const view = sp.view === "calendar" ? "calendar" : "list";
  const campaigns = await prisma.campaign.findMany({
    where: sp.status === "archived" ? { status: "ARCHIVED" } : { status: { not: "ARCHIVED" } },
    orderBy: [{ status: "asc" }, { startDate: "desc" }, { name: "asc" }],
    include: { brand: true, _count: { select: { cities: true, states: true } } },
  });
  const stats = await campaignStats(campaigns.map((c) => c.id));
  const tab = (k: string, l: string) => <Link href={`/campaigns?view=${k}`} className={`rounded-md px-2.5 py-1 text-sm ${view === k ? "bg-accent-soft text-accent font-medium" : "text-muted hover:text-text"}`}>{l}</Link>;

  return (
    <>
      <PageHeader title="Campaign Manager" description="Statistics count only posts you confirmed (or that Meta's official API confirmed)."
        actions={<LinkButton href="/campaigns/new">New campaign</LinkButton>} />
      <Card>
        <div className="flex items-center gap-1 border-b border-border px-3 py-2">{tab("list", "List")}{tab("calendar", "Calendar")}
          <Link className="ml-auto text-xs text-accent" href={sp.status === "archived" ? "/campaigns" : "/campaigns?status=archived"}>{sp.status === "archived" ? "Show current" : "Show archived"}</Link></div>
        {view === "list" ? (
          campaigns.length ? (
            <Table>
              <thead><tr><Th>Campaign</Th><Th>Status</Th><Th>Dates</Th><Th className="text-right">Opportunities</Th><Th className="text-right">Posted</Th><Th className="text-right">Pending</Th><Th className="text-right">Rejected</Th><Th>Goal</Th></tr></thead>
              <tbody>{campaigns.map((c) => {
                const st = stats.get(c.id)!;
                const pct = c.postingGoal ? Math.min(100, Math.round((st.posted / c.postingGoal) * 100)) : null;
                return (
                  <Tr key={c.id}>
                    <Td><Link className="font-medium hover:text-accent" href={`/campaigns/${c.id}`}>{c.name}</Link><div className="text-xs text-muted">{c.brand?.name ?? "No brand"} · {c._count.states} states · {c._count.cities} cities</div></Td>
                    <Td><Badge tone={CAMPAIGN_STATUS[c.status].tone}>{CAMPAIGN_STATUS[c.status].label}</Badge></Td>
                    <Td className="text-xs whitespace-nowrap">{fmtDate(c.startDate, "UTC")} – {fmtDate(c.endDate, "UTC")}</Td>
                    <Td className="text-right tabular">{st.opportunities}</Td>
                    <Td className="text-right tabular">{st.posted}</Td>
                    <Td className="text-right tabular">{st.pendingApproval + st.queued}</Td>
                    <Td className="text-right tabular">{st.rejected}</Td>
                    <Td className="min-w-32">{pct === null ? <span className="text-xs text-muted">No goal</span> : (
                      <div><div className="h-1.5 rounded-full bg-surface-2"><div className="h-1.5 rounded-full bg-accent" style={{ width: `${pct}%` }} /></div><div className="mt-0.5 text-[11px] text-muted tabular">{st.posted} / {c.postingGoal} ({pct}%)</div></div>
                    )}</Td>
                  </Tr>
                );
              })}</tbody>
            </Table>
          ) : <Empty>No campaigns yet.</Empty>
        ) : <Calendar month={sp.month} campaigns={campaigns} timeZone={s.timeZone} />}
      </Card>
    </>
  );
}

async function Calendar({ month, campaigns, timeZone }: { month?: string; campaigns: { id: string; name: string; startDate: Date | null; endDate: Date | null; status: string }[]; timeZone: string }) {
  const today = dateKeyInZone(new Date(), timeZone);
  const ym = month && /^\d{4}-\d{2}$/.test(month) ? month : today.slice(0, 7);
  const first = `${ym}-01`;
  const [y, m] = ym.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const startWeekday = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const gridStart = addDaysToKey(first, -startWeekday);
  const cells = Array.from({ length: Math.ceil((startWeekday + daysInMonth) / 7) * 7 }, (_, i) => addDaysToKey(gridStart, i));
  const from = startOfDayInZone(cells[0], timeZone);
  const to = startOfDayInZone(addDaysToKey(cells[cells.length - 1], 1), timeZone);
  const history = await prisma.postingHistory.findMany({ where: { status: "POSTED", occurredAt: { gte: from, lt: to } }, select: { occurredAt: true, campaignId: true } });
  const postedByDay = new Map<string, number>();
  for (const h of history) { const k = dateKeyInZone(h.occurredAt, timeZone); postedByDay.set(k, (postedByDay.get(k) ?? 0) + 1); }
  const key = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
  const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
  const title = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
  const dated = campaigns.filter((c) => c.startDate);
  return (
    <div className="p-3">
      <div className="mb-2 flex items-center justify-between">
        <Link className="text-sm text-accent" href={`/campaigns?view=calendar&month=${prev}`}>← Previous</Link>
        <h2 className="text-sm font-semibold">{title}</h2>
        <Link className="text-sm text-accent" href={`/campaigns?view=calendar&month=${next}`}>Next →</Link>
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-md border border-border bg-border text-xs">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="bg-surface-2 px-2 py-1 font-semibold text-muted">{d}</div>)}
        {cells.map((d) => {
          const inMonth = d.slice(0, 7) === ym;
          const active = dated.filter((c) => key(c.startDate)! <= d && (!c.endDate || key(c.endDate)! >= d));
          const posted = postedByDay.get(d) ?? 0;
          return (
            <div key={d} className={`min-h-24 bg-surface p-1.5 ${inMonth ? "" : "opacity-40"}`}>
              <div className="flex items-center justify-between">
                <span className={d === today ? "rounded bg-accent px-1.5 text-white font-semibold" : "text-muted"}>{Number(d.slice(8))}</span>
                {posted ? <span className="rounded bg-emerald-500/15 px-1 text-[10px] text-emerald-700 dark:text-emerald-300">{posted} posted</span> : null}
              </div>
              <ul className="mt-1 space-y-0.5">
                {active.slice(0, 3).map((c) => <li key={c.id}><Link href={`/campaigns/${c.id}`} className="block truncate rounded bg-accent-soft px-1 text-[10px] text-accent hover:underline">{c.name}</Link></li>)}
                {active.length > 3 ? <li className="text-[10px] text-muted">+{active.length - 3} more</li> : null}
              </ul>
            </div>
          );
        })}
      </div>
      {campaigns.length > dated.length ? <p className="mt-2 text-xs text-muted">{campaigns.length - dated.length} campaign(s) without a start date are not shown on the calendar.</p> : null}
    </div>
  );
}
