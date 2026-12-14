import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { rawPrisma as prisma } from "@/lib/db";
import { DOWN_AND_DIRTY_WHERE } from "@/lib/opportunity-query";
import { getProThreshold } from "@/lib/earned-pro";
import { getSettings } from "@/lib/settings";
import { countyLabel } from "@/lib/format";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Empty } from "@/components/ui/table";
import { ClaimControls, RemoveContributions } from "../../claim-controls";

export const metadata = { title: "Member" };
export const dynamic = "force-dynamic";

const SHOW = 500;

/** Admin view of one member: their earned-Pro claim, Down & Dirty groups and Master List contributions. */
export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const u = await prisma.user.findUnique({ where: { id } });
  if (!u) notFound();
  const s = await getSettings();
  const ddWhere = { ownerId: u.id, status: "ACTIVE" as const, ...DOWN_AND_DIRTY_WHERE };
  const [threshold, ddCount, groups, contributed, openReports] = await Promise.all([
    getProThreshold(),
    prisma.opportunity.count({ where: ddWhere }),
    prisma.opportunity.findMany({
      where: ddWhere, orderBy: [{ lastVerifiedAt: { sort: "desc", nulls: "last" } }, { name: "asc" }], take: SHOW,
      select: { id: true, name: true, url: true, normalizedUrl: true, memberCount: true, lastVerifiedAt: true, groupRules: true,
        city: { select: { name: true } }, county: { select: { name: true } }, state: { select: { name: true, abbreviation: true } },
        niches: { where: { niche: { ownerId: null } }, select: { niche: { select: { name: true } } } } },
    }),
    prisma.opportunity.count({ where: { ownerId: null, contributedById: u.id } }),
    prisma.masterReport.count({ where: { resolvedAt: null, opportunity: { contributedById: u.id } } }),
  ]);
  const onMaster = new Set((await prisma.opportunity.findMany({
    where: { ownerId: null, normalizedUrl: { in: groups.map((g) => g.normalizedUrl) } }, select: { normalizedUrl: true },
  })).map((m) => m.normalizedUrl));
  const fmt = (d: Date | null) => d ? new Intl.DateTimeFormat("en-US", { timeZone: s.timeZone, month: "short", day: "numeric", year: "numeric" }).format(d) : "—";
  const pending = Boolean(u.upgradeRequestedAt) && u.level === "BEGINNER" && !u.isAdmin;
  const withRules = groups.filter((g) => g.groupRules?.trim()).length;
  return (
    <>
      <PageHeader title={u.name ?? u.username} description={`@${u.username} · ${u.email ?? "no email"} · signed up ${fmt(u.createdAt)}`}
        actions={<>
          {u.isAdmin ? <Badge tone="blue">Admin</Badge> : u.level === "PRO" ? <Badge tone="green">{u.proEarnedAt ? "Pro (earned)" : "Pro"}</Badge> : <Badge tone="gray">Beginner</Badge>}
          {pending ? <Badge tone="yellow">Claim waiting</Badge> : null}
          <Link href="/admin" className="text-xs text-accent underline">Back to Admin</Link>
        </>} />

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Card className="p-4"><div className="text-xs text-muted">Down &amp; Dirty groups</div><div className="mt-1 text-2xl font-semibold tabular-nums">{ddCount} <span className="text-sm text-muted">/ {threshold}</span></div></Card>
        <Card className="p-4"><div className="text-xs text-muted">With posting rules recorded</div><div className="mt-1 text-2xl font-semibold tabular-nums">{withRules}<span className="text-sm text-muted">{groups.length < ddCount ? ` of first ${groups.length}` : ""}</span></div></Card>
        <Card className="p-4"><div className="text-xs text-muted">Master List entries they added</div><div className="mt-1 text-2xl font-semibold tabular-nums">{contributed ? <Link className="hover:underline" href={`/master-list?by=${u.id}`}>{contributed}</Link> : 0}</div></Card>
        <Card className="p-4"><div className="text-xs text-muted">Open reports on their entries</div><div className={`mt-1 text-2xl font-semibold tabular-nums ${openReports ? "text-red-500" : ""}`}>{openReports ? <Link className="hover:underline" href="/admin/reports">{openReports}</Link> : 0}</div></Card>
      </div>

      {pending ? (
        <Card className="mb-4 border-amber-500/40">
          <CardHeader title="Pro claim waiting" description={`Claimed ${fmt(u.upgradeRequestedAt)} with ${ddCount} Down & Dirty groups. Agreed to share: ${u.shareConsentAt ? fmt(u.shareConsentAt) : "no"}. Spot-check a few groups below, then approve or decline.`} />
          <ClaimControls id={u.id} name={u.name ?? u.username} count={ddCount} />
        </Card>
      ) : u.proClaimDeclinedAt && u.level === "BEGINNER" ? (
        <Card className="mb-4 p-4 text-sm"><strong>Last claim declined</strong> {fmt(u.proClaimDeclinedAt)}: {u.proClaimNote}</Card>
      ) : null}

      {contributed ? (
        <Card className="mb-4 flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
          <span>{u.proEarnedAt && u.level === "PRO" ? "Their new and updated Down & Dirty groups are shared automatically." : "Automatic sharing is off for this member (not earned Pro, or set back to Beginner)."}</span>
          <RemoveContributions id={u.id} count={contributed} />
        </Card>
      ) : null}

      <Card>
        <CardHeader title={`Their Down & Dirty groups (${ddCount})`} description={ddCount > SHOW ? `Showing the ${SHOW} most recently checked.` : "Most recently checked first. Open a few on Facebook to check them."} />
        {groups.length ? (
          <div className="w-full overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead><tr className="text-left text-[11px] uppercase tracking-wide text-muted">
                <th className="px-3 py-2 border-b border-border">Group</th><th className="px-3 py-2 border-b border-border">Place</th>
                <th className="px-3 py-2 border-b border-border">Members</th><th className="px-3 py-2 border-b border-border">Checked</th>
                <th className="px-3 py-2 border-b border-border">Rules</th><th className="px-3 py-2 border-b border-border">Master List</th>
              </tr></thead>
              <tbody>{groups.map((g) => (
                <tr key={g.id} className="align-top hover:bg-surface-2/60">
                  <td className="px-3 py-2 border-b border-border">
                    <a href={g.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-accent hover:underline">{g.name} <ExternalLink size={11} aria-hidden /></a>
                    {g.niches.length ? <div className="mt-0.5 flex flex-wrap gap-1">{g.niches.map((n) => <Badge key={n.niche.name} tone="blue">{n.niche.name}</Badge>)}</div> : null}
                  </td>
                  <td className="px-3 py-2 border-b border-border whitespace-nowrap">{[g.city?.name, g.county?.name ? countyLabel(g.county.name) : null, g.state.abbreviation ?? g.state.name].filter(Boolean).join(", ")}</td>
                  <td className="px-3 py-2 border-b border-border tabular-nums">{g.memberCount?.toLocaleString() ?? "—"}</td>
                  <td className="px-3 py-2 border-b border-border whitespace-nowrap">{fmt(g.lastVerifiedAt)}</td>
                  <td className="px-3 py-2 border-b border-border">{g.groupRules?.trim() ? <Badge tone="green">Recorded</Badge> : <span className="text-xs text-muted">None</span>}</td>
                  <td className="px-3 py-2 border-b border-border">{onMaster.has(g.normalizedUrl) ? <Badge tone="gray">Already on</Badge> : <Badge tone="yellow">New</Badge>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <Empty>No Down &amp; Dirty groups yet.</Empty>}
      </Card>
    </>
  );
}
