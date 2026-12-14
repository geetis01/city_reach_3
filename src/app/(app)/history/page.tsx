import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { getRefData } from "@/lib/refdata";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Empty } from "@/components/ui/table";
import { Input, Select, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { POST_STATUS, METHOD } from "@/lib/labels";
import { fmtDateTime } from "@/lib/format";
import { startOfDayInZone, addDaysToKey } from "@/lib/eligibility";
import type { Prisma } from "@/generated/prisma/client";
import { HistoryRow } from "./history-row";

export const metadata = { title: "Posting History" };

export default async function HistoryPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const s = await getSettings();
  const ref = await getRefData();
  const page = Math.max(1, Number(sp.page ?? 1) || 1);
  const size = 50;
  const and: Prisma.PostingHistoryWhereInput[] = [];
  if (sp.status && sp.status in POST_STATUS) and.push({ status: sp.status as never });
  if (sp.method === "MANUAL" || sp.method === "META_API") and.push({ method: sp.method });
  if (sp.campaign) and.push({ campaignId: sp.campaign });
  if (sp.brand) and.push({ brandId: sp.brand });
  if (sp.opportunity) and.push({ opportunityId: sp.opportunity });
  if (sp.state) { const st = ref.states.find((x) => x.id === sp.state); if (st) and.push({ stateName: st.name }); }
  if (sp.from && /^\d{4}-\d{2}-\d{2}$/.test(sp.from)) and.push({ occurredAt: { gte: startOfDayInZone(sp.from, s.timeZone) } });
  if (sp.to && /^\d{4}-\d{2}-\d{2}$/.test(sp.to)) and.push({ occurredAt: { lt: startOfDayInZone(addDaysToKey(sp.to, 1), s.timeZone) } });
  if (sp.q) { const c = { contains: sp.q, mode: "insensitive" as const }; and.push({ OR: [{ opportunityName: c }, { cityName: c }, { content: c }, { notes: c }] }); }
  const where = and.length ? { AND: and } : {};
  const [rows, total] = await Promise.all([
    prisma.postingHistory.findMany({ where, orderBy: { occurredAt: "desc" }, skip: (page - 1) * size, take: size, include: { campaign: { select: { name: true } }, brand: { select: { name: true } } } }),
    prisma.postingHistory.count({ where }),
  ]);
  const qs = (p: number) => { const u = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]); u.set("page", String(p)); return `?${u}`; };
  const exp = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && k !== "page") as [string, string][]); exp.set("entity", "history"); exp.set("format", "csv");

  return (
    <>
      <PageHeader title="Posting History" description="A permanent record of every posting outcome. Entries are never deleted; status changes are noted on the entry."
        actions={<a className="text-sm text-accent hover:underline" href={`/api/export?${exp}`}>Export CSV</a>} />
      <Card>
        <form className="grid gap-2 border-b border-border p-3 grid-cols-2 md:grid-cols-4 xl:grid-cols-8" action="/history">
          <div className="col-span-2"><Label htmlFor="h-q">Search</Label><Input id="h-q" name="q" defaultValue={sp.q} placeholder="Group, city, content, notes" /></div>
          <div><Label htmlFor="h-s">Status</Label><Select id="h-s" name="status" defaultValue={sp.status ?? ""}><option value="">Any</option>{Object.entries(POST_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></div>
          <div><Label htmlFor="h-m">Method</Label><Select id="h-m" name="method" defaultValue={sp.method ?? ""}><option value="">Any</option><option value="MANUAL">Manual</option><option value="META_API">Meta API</option></Select></div>
          <div><Label htmlFor="h-c">Campaign</Label><Select id="h-c" name="campaign" defaultValue={sp.campaign ?? ""}><option value="">Any</option>{ref.campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></div>
          <div><Label htmlFor="h-b">Brand</Label><Select id="h-b" name="brand" defaultValue={sp.brand ?? ""}><option value="">Any</option>{ref.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></div>
          <div><Label htmlFor="h-f">From</Label><Input id="h-f" type="date" name="from" defaultValue={sp.from} /></div>
          <div><Label htmlFor="h-t">To</Label><Input id="h-t" type="date" name="to" defaultValue={sp.to} /></div>
          <div className="col-span-2 md:col-span-4 xl:col-span-8 flex gap-2"><Button size="sm" type="submit">Filter</Button><Link href="/history" className="text-xs text-muted self-center">Reset</Link><span className="ml-auto self-center text-xs text-muted">{total.toLocaleString()} entries</span></div>
        </form>
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-[11px] uppercase tracking-wide text-muted bg-surface-2">
                <th className="px-3 py-2">When</th><th className="px-3 py-2">Opportunity</th><th className="px-3 py-2">Brand / campaign</th><th className="px-3 py-2">Content</th><th className="px-3 py-2">Method</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Facebook post</th>
              </tr></thead>
              <tbody>{rows.map((h) => (
                <HistoryRow key={h.id} h={{
                  id: h.id, when: fmtDateTime(h.occurredAt, s.timeZone), opportunityId: h.opportunityId, opportunityName: h.opportunityName,
                  place: [h.cityName, h.stateName].filter(Boolean).join(", "), brand: h.brand?.name ?? null, campaign: h.campaign?.name ?? null,
                  content: h.content, method: METHOD[h.method], status: h.status, url: h.facebookPostUrl, notes: h.notes,
                }} />
              ))}</tbody>
            </table>
          </div>
        ) : <Empty>No posting history matches.</Empty>}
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
