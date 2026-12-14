import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { rawPrisma as prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Empty } from "@/components/ui/table";
import { ReportControls } from "../claim-controls";

export const metadata = { title: "Master List reports" };
export const dynamic = "force-dynamic";

const REASON: Record<string, string> = {
  NEEDS_APPROVAL: "Now needs approval", BROKEN_LINK: "Deleted or broken link", NOT_RELEVANT: "Wrong place, niche or not real", OTHER: "Other",
};

/** Open reports from members about Master List entries, grouped by entry. */
export default async function ReportsPage() {
  await requireAdmin();
  const s = await getSettings();
  const reports = await prisma.masterReport.findMany({
    where: { resolvedAt: null }, orderBy: { createdAt: "desc" }, take: 500,
    include: { reporter: { select: { username: true } }, opportunity: { select: { id: true, name: true, url: true, contributedById: true, state: { select: { abbreviation: true, name: true } }, city: { select: { name: true } } } } },
  });
  const byEntry = new Map<string, typeof reports>();
  for (const r of reports) byEntry.set(r.opportunityId, [...(byEntry.get(r.opportunityId) ?? []), r]);
  const contributors = new Map((await prisma.user.findMany({
    where: { id: { in: [...new Set(reports.map((r) => r.opportunity.contributedById).filter((x): x is string => !!x))] } }, select: { id: true, username: true },
  })).map((u) => [u.id, u.username]));
  const fmt = (d: Date) => new Intl.DateTimeFormat("en-US", { timeZone: s.timeZone, month: "short", day: "numeric" }).format(d);
  return (
    <>
      <PageHeader title="Master List reports" description="Problems members reported on Master List entries. Check the group on Facebook, then remove the entry or dismiss the reports."
        actions={<Link href="/admin" className="text-xs text-accent underline">Back to Admin</Link>} />
      <Card>
        {byEntry.size ? (
          <ul className="divide-y divide-border">
            {[...byEntry.values()].map((rs) => {
              const o = rs[0].opportunity;
              return (
                <li key={o.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <a href={o.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-accent hover:underline">{o.name} <ExternalLink size={11} aria-hidden /></a>
                    <span className="ml-2 text-xs text-muted">{[o.city?.name, o.state.abbreviation ?? o.state.name].filter(Boolean).join(", ")}</span>
                    <div className="text-xs text-muted">Added by {o.contributedById ? <Link className="text-accent underline" href={`/admin/members/${o.contributedById}`}>{contributors.get(o.contributedById) ?? "a deleted member"}</Link> : "an admin"}</div>
                    <ul className="mt-1 space-y-0.5 text-sm">
                      {rs.map((r) => <li key={r.id}><Badge tone="yellow">{REASON[r.reason]}</Badge> <span className="text-xs text-muted">@{r.reporter.username}, {fmt(r.createdAt)}</span>{r.note ? <span className="ml-1">— {r.note}</span> : null}</li>)}
                    </ul>
                  </div>
                  <ReportControls opportunityId={o.id} />
                </li>
              );
            })}
          </ul>
        ) : <Empty>No open reports.</Empty>}
      </Card>
    </>
  );
}
