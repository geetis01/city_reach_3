import Link from "next/link";
import { countyLabel } from "@/lib/format";
import { requireOwner } from "@/lib/auth";
import { listMaster } from "@/lib/master";
import { getRefData } from "@/lib/refdata";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Empty } from "@/components/ui/table";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SUPPORT_EMAIL } from "@/lib/site";
import { MasterTable } from "./master-table";
import { proProgress } from "@/lib/earned-pro";
import { ProProgress } from "@/components/pro-progress";

export const metadata = { title: "Master List" };

export default async function MasterListPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireOwner();
  const sp = await searchParams;
  const type = sp.type === "GROUP" || sp.type === "PAGE" ? sp.type : undefined;
  // Admins can list the entries one member contributed (from the member's review page).
  const by = me.isAdmin && sp.by ? sp.by : undefined;
  const data = await listMaster(me, { q: sp.q, stateId: sp.state || undefined, nicheId: sp.niche || undefined, type, noApproval: sp.easy === "1", contributedById: by, page: Number(sp.page) || 1 });
  const [ref, progress] = await Promise.all([getRefData(), proProgress(me)]);
  const qs = (page: number) => {
    const n = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]);
    n.set("page", String(page));
    return `/master-list?${n}`;
  };
  return (
    <>
      <PageHeader title="Master List"
        description="A ready-made list of local and niche Facebook groups and pages, shared with every member. Filter for groups recorded as needing no approval to join or post, then add them to your own list and start posting."
        actions={data.pro ? <Badge tone="green">Pro access</Badge> : <Badge tone="yellow">Beginner — preview</Badge>} />
      {!data.pro ? (
        <>
          <p className="mb-2 text-sm"><strong>You&apos;re previewing the Master List.</strong> Beginners see group names and places. Facebook links, posting rules and
            &ldquo;Add to my groups&rdquo; are for Pro members, and Pro is free for members who build their Down &amp; Dirty list.</p>
          <ProProgress p={progress} className="mb-4" />
        </>
      ) : null}
      {by ? <p className="mb-2 text-sm">Showing entries added by one member. <Link className="text-accent underline" href={`/admin/members/${by}`}>Back to the member</Link> · <Link className="text-accent underline" href="/master-list">Show all</Link></p> : null}
      <form className="mb-3 flex flex-wrap items-end gap-2" role="search">
        {by ? <input type="hidden" name="by" value={by} /> : null}
        <Input name="q" defaultValue={sp.q ?? ""} placeholder="Search name, city, county, category…" className="w-64" aria-label="Search the Master List" />
        <Select name="state" defaultValue={sp.state ?? ""} className="w-48" aria-label="State">
          <option value="">All states</option>
          {ref.states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        <Select name="niche" defaultValue={sp.niche ?? ""} className="w-52" aria-label="Niche">
          <option value="">All niches</option>
          {ref.niches.filter((n) => !n.ownerId).map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
        </Select>
        <Select name="type" defaultValue={type ?? ""} className="w-36" aria-label="Type">
          <option value="">Groups and pages</option><option value="GROUP">Groups</option><option value="PAGE">Pages</option>
        </Select>
        <label className="flex h-9 items-center gap-2 text-sm"><input type="checkbox" name="easy" value="1" defaultChecked={sp.easy === "1"} /> No approval needed to join or post</label>
        <Button type="submit" size="sm">Filter</Button>
        {Object.values(sp).some(Boolean) ? <Link href="/master-list" className="text-xs text-accent underline">Clear</Link> : null}
      </form>
      <Card>
        {data.rows.length ? (
          <MasterTable rows={data.rows.map((r) => ({
            id: r.id, name: r.name, type: r.type, memberCount: r.memberCount,
            place: [r.city?.name, r.county?.name ? countyLabel(r.county.name) : null, r.state.abbreviation ?? r.state.name].filter(Boolean).join(", "),
            category: r.category?.name ?? null, niches: r.niches.map((n) => n.niche.name),
            url: r.url ?? null, joinApproval: r.joinApproval ?? null, postApproval: r.postApproval ?? null,
            groupRules: r.groupRules ?? null, minDaysBetweenPosts: r.minDaysBetweenPosts ?? null,
          }))} pro={data.pro} isAdmin={me.isAdmin} supportEmail={SUPPORT_EMAIL} proThreshold={progress.threshold} />
        ) : (
          <Empty>{me.isAdmin
            ? <>The Master List is empty. Add groups to <Link className="text-accent underline" href="/my-list">My Groups &amp; Pages</Link>, select them, and choose &ldquo;Publish to the shared Master List&rdquo;.</>
            : "No entries match yet. New groups are added regularly — check back soon."}</Empty>
        )}
      </Card>
      <div className="mt-3 flex items-center justify-between text-xs text-muted">
        <span>{data.total} entr{data.total === 1 ? "y" : "ies"}</span>
        <span className="flex gap-3">
          {data.page > 1 ? <Link className="text-accent underline" href={qs(data.page - 1)}>Previous</Link> : null}
          <span>Page {data.page} of {data.pages}</span>
          {data.page < data.pages ? <Link className="text-accent underline" href={qs(data.page + 1)}>Next</Link> : null}
        </span>
      </div>
    </>
  );
}
