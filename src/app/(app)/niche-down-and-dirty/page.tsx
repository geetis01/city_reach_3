import Link from "next/link";
import { countyLabel } from "@/lib/format";
import { requireOwner } from "@/lib/auth";
import { listMaster, nicheDownDirtyCounts } from "@/lib/master";
import { getRefData } from "@/lib/refdata";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Empty } from "@/components/ui/table";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SUPPORT_EMAIL } from "@/lib/site";
import { cn } from "@/lib/utils";
import { MasterTable } from "../master-list/master-table";
import { proProgress } from "@/lib/earned-pro";
import { ProProgress } from "@/components/pro-progress";

export const metadata = { title: "Niche Down & Dirty" };

/**
 * Master List groups and pages tagged with a niche whose joining and posting are both recorded as needing no approval.
 * Pro members get links, rules and "Add to my groups"; Beginners see the same locked preview as the Master List.
 */
export default async function NicheDownDirtyPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireOwner();
  const sp = await searchParams;
  const type = sp.type === "GROUP" || sp.type === "PAGE" ? sp.type : undefined;
  const stateId = sp.state || undefined;
  const [data, counts, ref, progress] = await Promise.all([
    listMaster(me, { q: sp.q, stateId, nicheId: sp.niche || undefined, type, noApproval: true, nicheOnly: true, page: Number(sp.page) || 1 }),
    nicheDownDirtyCounts({ stateId, type }),
    getRefData(),
    proProgress(me),
  ]);
  const link = (over: Record<string, string | undefined>) => {
    const all: Record<string, string | undefined> = { ...sp, page: undefined, ...over };
    const n = new URLSearchParams(Object.entries(all).filter((e): e is [string, string] => Boolean(e[1])));
    const q = n.toString();
    return `/niche-down-and-dirty${q ? `?${q}` : ""}`;
  };
  return (
    <>
      <PageHeader title="Niche Down & Dirty"
        description={<>Niche groups and pages from the Master List where <strong>joining</strong> and <strong>posting</strong> are both recorded as needing <Badge tone="green" dot>No approval</Badge>. Join, and your post can go up straight away.</>}
        actions={data.pro ? <Badge tone="green">Pro access</Badge> : <Badge tone="yellow">Beginner — preview</Badge>} />
      {!data.pro ? (
        <>
          <p className="mb-2 text-sm"><strong>Niche Down &amp; Dirty is a Pro list.</strong> Beginners see which niches have ready-to-post groups and the group names.
            Facebook links, posting rules and &ldquo;Add to my groups&rdquo; are for Pro members, and Pro is free for members who build their Down &amp; Dirty list.</p>
          <ProProgress p={progress} className="mb-4" />
        </>
      ) : null}
      {counts.length ? (
        <div className="mb-3 flex flex-wrap gap-1.5" aria-label="Niches with ready-to-post groups">
          <Link href={link({ niche: undefined })} className={cn("rounded-full border px-2.5 py-1 text-xs", !sp.niche ? "border-accent bg-accent text-white" : "border-border hover:border-accent")}>All niches</Link>
          {counts.map((c) => (
            <Link key={c.id} href={link({ niche: c.id })}
              className={cn("rounded-full border px-2.5 py-1 text-xs", sp.niche === c.id ? "border-accent bg-accent text-white" : "border-border hover:border-accent")}>
              {c.name} <span className="opacity-70">{c.count}</span>
            </Link>
          ))}
        </div>
      ) : null}
      <form className="mb-3 flex flex-wrap items-end gap-2" role="search">
        {sp.niche ? <input type="hidden" name="niche" value={sp.niche} /> : null}
        <Input name="q" defaultValue={sp.q ?? ""} placeholder="Search name, city, county, niche…" className="w-64" aria-label="Search" />
        <Select name="state" defaultValue={sp.state ?? ""} className="w-48" aria-label="State">
          <option value="">All states</option>
          {ref.states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        <Select name="type" defaultValue={type ?? ""} className="w-36" aria-label="Type">
          <option value="">Groups and pages</option><option value="GROUP">Groups</option><option value="PAGE">Pages</option>
        </Select>
        <Button type="submit" size="sm">Filter</Button>
        {Object.values(sp).some(Boolean) ? <Link href="/niche-down-and-dirty" className="text-xs text-accent underline">Clear</Link> : null}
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
            ? <>No niche groups qualify yet. Tag groups in <Link className="text-accent underline" href="/my-list">My Groups &amp; Pages</Link> with a niche, record joining and posting as &ldquo;No approval&rdquo;, then publish them to the Master List.</>
            : "No ready-to-post niche groups match yet. New groups are added regularly — check back soon."}</Empty>
        )}
      </Card>
      <div className="mt-3 flex items-center justify-between text-xs text-muted">
        <span>{data.total} entr{data.total === 1 ? "y" : "ies"}</span>
        <span className="flex gap-3">
          {data.page > 1 ? <Link className="text-accent underline" href={`${link({})}${link({}).includes("?") ? "&" : "?"}page=${data.page - 1}`}>Previous</Link> : null}
          <span>Page {data.page} of {data.pages}</span>
          {data.page < data.pages ? <Link className="text-accent underline" href={`${link({})}${link({}).includes("?") ? "&" : "?"}page=${data.page + 1}`}>Next</Link> : null}
        </span>
      </div>
    </>
  );
}
