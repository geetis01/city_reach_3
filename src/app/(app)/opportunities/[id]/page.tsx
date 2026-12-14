import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { OpportunityForm } from "@/components/opportunities/opportunity-form";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, Th, Td, Tr, Empty } from "@/components/ui/table";
import { oppFormOptions, toFormValues } from "@/lib/opp-form-data";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { POST_STATUS, METHOD } from "@/lib/labels";
import { isEligibleToday } from "@/lib/eligibility";
import { updateOpportunityAction } from "../../master-list/actions";
import { OpportunityActions } from "./opportunity-actions";
import { ApprovalBadge, MembershipBadge } from "@/components/opportunities/badges";

export default async function OpportunityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const o = await prisma.opportunity.findUnique({
    where: { id },
    include: {
      state: true, city: true, county: true,
      niches: { select: { nicheId: true } },
      campaigns: { include: { campaign: { select: { id: true, name: true, status: true } } } },
      history: { orderBy: { occurredAt: "desc" }, take: 50, include: { campaign: { select: { name: true } } } },
    },
  });
  if (!o) notFound();
  const s = await getSettings();
  const opts = await oppFormOptions();
  const action = updateOpportunityAction.bind(null, o.id);
  const eligible = isEligibleToday(o, s.timeZone);
  const isDD = o.type === "GROUP" && o.joinApproval === "NO_APPROVAL" && o.postApproval === "NO_APPROVAL";

  return (
    <>
      <PageHeader title={o.name}
        description={<span className="flex flex-wrap items-center gap-2">
          <span>{o.type === "GROUP" ? "Group" : "Page"} · {[o.city?.name, o.county ? `${o.county.name} County` : null, o.state.name].filter(Boolean).join(", ")}</span>
          <MembershipBadge value={o.membershipStatus} />
          <ApprovalBadge kind="Join" value={o.joinApproval} />
          <ApprovalBadge kind="Post" value={o.postApproval} />
          {isDD ? <Badge tone="blue">Down & Dirty</Badge> : null}
          {o.status === "ARCHIVED" ? <Badge tone="gray">Archived</Badge> : null}
          {eligible ? <Badge tone="green">Eligible today</Badge> : <Badge tone="neutral">Next eligible {fmtDate(o.nextEligibleAt, s.timeZone)}</Badge>}
        </span>}
        actions={<>
          <a href={o.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-3 text-sm hover:bg-surface-2"><ExternalLink size={14} /> Open Facebook</a>
          <OpportunityActions id={o.id} archived={o.status === "ARCHIVED"} favorite={o.isFavorite} />
        </>} />

      <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 xl:grid-cols-[1fr_380px]">
        <OpportunityForm initial={toFormValues(o)} action={action} submitLabel="Save changes" {...opts} />
        <div className="space-y-4">
          <Card>
            <CardHeader title="Record" />
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 p-4 text-sm">
              <dt className="text-muted">Record ID</dt><dd className="font-mono text-xs break-all">{o.id}</dd>
              <dt className="text-muted">Matches as</dt><dd className="font-mono text-xs break-all">{o.normalizedUrl}</dd>
              <dt className="text-muted">Total posts</dt><dd className="tabular">{o.totalPosts}</dd>
              <dt className="text-muted">Last posted</dt><dd>{fmtDateTime(o.lastPostedAt, s.timeZone)}</dd>
              <dt className="text-muted">Next eligible</dt><dd>{o.nextEligibleAt ? fmtDate(o.nextEligibleAt, s.timeZone) : "Now"}</dd>
              <dt className="text-muted">Date added</dt><dd>{fmtDateTime(o.createdAt, s.timeZone)}</dd>
              <dt className="text-muted">Date updated</dt><dd>{fmtDateTime(o.updatedAt, s.timeZone)}</dd>
            </dl>
          </Card>
          <Card>
            <CardHeader title="Campaigns" />
            {o.campaigns.length ? (
              <ul className="p-4 space-y-1 text-sm">{o.campaigns.map((c) => (
                <li key={c.campaignId}><Link className="text-accent hover:underline" href={`/campaigns/${c.campaignId}`}>{c.campaign.name}</Link></li>
              ))}</ul>
            ) : <Empty>Not in any campaign.</Empty>}
          </Card>
          <Card>
            <CardHeader title="Posting history" description="Most recent 50" />
            {o.history.length ? (
              <Table><thead><tr><Th>Date</Th><Th>Status</Th><Th>Method</Th></tr></thead><tbody>
                {o.history.map((h) => (
                  <Tr key={h.id}>
                    <Td className="whitespace-nowrap text-xs">{fmtDateTime(h.occurredAt, s.timeZone)}<div className="text-muted">{h.campaign?.name}</div></Td>
                    <Td><Badge tone={POST_STATUS[h.status].tone}>{POST_STATUS[h.status].label}</Badge></Td>
                    <Td className="text-xs text-muted">{METHOD[h.method]}</Td>
                  </Tr>
                ))}
              </tbody></Table>
            ) : <Empty>No posts recorded yet.</Empty>}
          </Card>
        </div>
      </div>
    </>
  );
}
