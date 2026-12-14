import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Empty } from "@/components/ui/table";
import { Input, Select, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ACTIONS } from "@/lib/activity";
import { fmtDateTime } from "@/lib/format";
import { startOfDayInZone, addDaysToKey } from "@/lib/eligibility";
import type { Prisma } from "@/generated/prisma/client";

export const metadata = { title: "Activity Log" };

const LABELS: Record<string, string> = {
  [ACTIONS.OPP_ADDED]: "Opportunity added", [ACTIONS.OPP_EDITED]: "Opportunity edited", [ACTIONS.OPP_ARCHIVED]: "Opportunity archived",
  [ACTIONS.OPP_RESTORED]: "Opportunity restored", [ACTIONS.APPROVAL_CHANGED]: "Approval changed", [ACTIONS.MEMBERSHIP_CHANGED]: "Membership changed",
  [ACTIONS.POSTING]: "Posting", [ACTIONS.CAMPAIGN_CREATED]: "Campaign created", [ACTIONS.CAMPAIGN_EDITED]: "Campaign edited",
  [ACTIONS.IMPORT]: "Data import", [ACTIONS.EXPORT]: "Data export", [ACTIONS.BACKUP_CREATED]: "Backup created", [ACTIONS.BACKUP_RESTORED]: "Backup restored",
  [ACTIONS.GEO_CHANGED]: "Geography", [ACTIONS.CONTENT_CHANGED]: "Content", [ACTIONS.SETTINGS_CHANGED]: "Settings", [ACTIONS.AUTH]: "Sign-in / security",
};

function href(type: string, id: string | null) {
  if (!id) return null;
  return ({ opportunity: `/opportunities/${id}`, campaign: `/campaigns/${id}`, brand: `/brands/${id}`, post: `/post-builder/${id}`, serviceAd: `/service-ads/${id}`, city: `/cities/${id}`, state: `/states/${id}`, queue: `/posting-center/${id}` } as Record<string, string>)[type] ?? null;
}

export default async function ActivityPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const s = await getSettings();
  const page = Math.max(1, Number(sp.page ?? 1) || 1);
  const size = 100;
  const and: Prisma.ActivityLogWhereInput[] = [];
  if (sp.action) and.push({ action: sp.action });
  if (sp.q) and.push({ OR: [{ summary: { contains: sp.q, mode: "insensitive" } }, { entityId: sp.q }] });
  if (sp.from && /^\d{4}-\d{2}-\d{2}$/.test(sp.from)) and.push({ createdAt: { gte: startOfDayInZone(sp.from, s.timeZone) } });
  if (sp.to && /^\d{4}-\d{2}-\d{2}$/.test(sp.to)) and.push({ createdAt: { lt: startOfDayInZone(addDaysToKey(sp.to, 1), s.timeZone) } });
  const where = and.length ? { AND: and } : {};
  const [rows, total] = await Promise.all([
    prisma.activityLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * size, take: size }),
    prisma.activityLog.count({ where }),
  ]);
  const qs = (p: number) => { const u = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]); u.set("page", String(p)); return `?${u}`; };
  return (
    <>
      <PageHeader title="Activity Log" description="Every change, with timestamps and the affected record." />
      <Card>
        <form className="grid gap-2 border-b border-border p-3 grid-cols-2 md:grid-cols-5" action="/activity">
          <div className="col-span-2"><Label htmlFor="a-q">Search</Label><Input id="a-q" name="q" defaultValue={sp.q} placeholder="Text or record ID" /></div>
          <div><Label htmlFor="a-a">Type</Label><Select id="a-a" name="action" defaultValue={sp.action ?? ""}><option value="">All</option>{Object.entries(LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
          <div><Label htmlFor="a-f">From</Label><Input id="a-f" type="date" name="from" defaultValue={sp.from} /></div>
          <div><Label htmlFor="a-t">To</Label><Input id="a-t" type="date" name="to" defaultValue={sp.to} /></div>
          <div className="col-span-2 md:col-span-5 flex gap-2"><Button size="sm">Filter</Button><Link href="/activity" className="self-center text-xs text-muted">Reset</Link><span className="ml-auto self-center text-xs text-muted">{total.toLocaleString()} entries</span></div>
        </form>
        {rows.length ? (
          <ul className="divide-y divide-border">
            {rows.map((r) => {
              const link = href(r.entityType, r.entityId);
              return (
                <li key={r.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-4 py-2 text-sm">
                  <time className="w-40 shrink-0 text-xs text-muted tabular" dateTime={r.createdAt.toISOString()}>{fmtDateTime(r.createdAt, s.timeZone)}</time>
                  <span className="w-36 shrink-0 text-xs font-medium text-accent">{LABELS[r.action] ?? r.action}</span>
                  <span className="min-w-0 flex-1">{link ? <Link className="hover:underline" href={link}>{r.summary}</Link> : r.summary}</span>
                  {r.entityId ? <span className="font-mono text-[10px] text-muted">{r.entityType}:{r.entityId.slice(0, 10)}</span> : null}
                </li>
              );
            })}
          </ul>
        ) : <Empty>No activity matches.</Empty>}
        {total > size ? (
          <nav className="flex justify-between border-t border-border px-3 py-2 text-sm" aria-label="Pagination">
            {page > 1 ? <Link className="text-accent" href={qs(page - 1)}>← Newer</Link> : <span />}
            <span className="text-xs text-muted">Page {page} of {Math.ceil(total / size)}</span>
            {page * size < total ? <Link className="text-accent" href={qs(page + 1)}>Older →</Link> : <span />}
          </nav>
        ) : null}
      </Card>
    </>
  );
}
