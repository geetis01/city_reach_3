import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { campaignStats } from "@/lib/campaign-stats";
import { campaignFormOptions } from "@/lib/campaign-form-data";
import { PageHeader } from "@/components/ui/page-header";
import { LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, Th, Td, Tr, Empty } from "@/components/ui/table";
import { CAMPAIGN_STATUS, POST_STATUS } from "@/lib/labels";
import { fmtDateTime, toDateInput } from "@/lib/format";
import { CampaignForm } from "../campaign-form";
import { saveCampaignAction } from "../actions";
import { AddMatching, CampaignOppTable } from "./campaign-client";
import { ApprovalBadge, MembershipBadge } from "@/components/opportunities/badges";

export default async function CampaignPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const { tab = "overview" } = await searchParams;
  const c = await prisma.campaign.findUnique({
    where: { id },
    include: { brand: true, states: { include: { state: true } }, cities: { include: { city: { include: { state: true } } } }, templates: { include: { post: true } } },
  });
  if (!c) notFound();
  const s = await getSettings();
  const st = (await campaignStats([id])).get(id)!;
  const tabs = [["overview", "Overview"], ["opportunities", `Opportunities (${st.opportunities})`], ["edit", "Edit"]];
  const card = (label: string, n: number | string, tone = "") => (
    <div className="rounded-lg border border-border bg-surface p-3"><div className="text-xs text-muted">{label}</div><div className={`text-xl font-semibold tabular ${tone}`}>{n}</div></div>
  );

  return (
    <>
      <PageHeader title={c.name}
        description={<span className="flex flex-wrap items-center gap-2"><Badge tone={CAMPAIGN_STATUS[c.status].tone}>{CAMPAIGN_STATUS[c.status].label}</Badge>{c.brand ? <span>{c.brand.name}</span> : null}{c.targetAudience ? <span>· {c.targetAudience}</span> : null}</span>}
        actions={<><LinkButton variant="secondary" href={`/master-list?campaign=${id}`}>Open in Master List</LinkButton><LinkButton href={`/posting-center/new?campaign=${id}`}>Start posting session</LinkButton></>} />
      <nav className="mb-4 flex gap-1 border-b border-border" aria-label="Campaign sections">
        {tabs.map(([k, l]) => <Link key={k} href={`/campaigns/${id}?tab=${k}`} className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === k ? "border-accent text-accent font-medium" : "border-transparent text-muted hover:text-text"}`}>{l}</Link>)}
      </nav>

      {tab === "overview" ? <Overview /> : tab === "opportunities" ? <Opps /> : (
        <CampaignForm isNew={false} action={saveCampaignAction.bind(null, id)} {...await campaignFormOptions()} initial={{
          name: c.name, description: c.description ?? "", brandId: c.brandId ?? "", targetAudience: c.targetAudience ?? "",
          startDate: toDateInput(c.startDate), endDate: toDateInput(c.endDate), status: c.status, postingGoal: c.postingGoal?.toString() ?? "",
          notes: c.notes ?? "", businessName: c.businessName ?? "", website: c.website ?? "", offer: c.offer ?? "", price: c.price ?? "",
          contactEmail: c.contactEmail ?? "", phone: c.phone ?? "", callToAction: c.callToAction ?? "",
          stateIds: c.states.map((x) => x.stateId), cityIds: c.cities.map((x) => x.cityId), templateIds: c.templates.map((x) => x.postId),
        }} />
      )}
    </>
  );

  async function Overview() {
    const [recent, byCity] = await Promise.all([
      prisma.postingHistory.findMany({ where: { campaignId: id }, orderBy: { occurredAt: "desc" }, take: 25 }),
      prisma.postingHistory.groupBy({ by: ["cityName", "stateName"], where: { campaignId: id, status: "POSTED" }, _count: true, orderBy: { _count: { cityName: "desc" } }, take: 15 }),
    ]);
    const pct = c!.postingGoal ? Math.min(100, Math.round((st.posted / c!.postingGoal) * 100)) : null;
    return (
      <div className="space-y-4">
        <div className="grid gap-3 grid-cols-2 md:grid-cols-4 xl:grid-cols-7">
          {card("Opportunities", st.opportunities)}{card("Posted", st.posted, "text-emerald-600 dark:text-emerald-400")}{card("Groups reached", st.reached)}
          {card("Pending approval", st.pendingApproval, "text-amber-600 dark:text-amber-300")}{card("Ready in queue", st.queued)}{card("Rejected", st.rejected, "text-red-500")}
          {card("Goal", c!.postingGoal ? `${pct}%` : "—")}
        </div>
        <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 xl:grid-cols-[1fr_360px]">
          <Card>
            <CardHeader title="Recent activity" description="Recorded posting history for this campaign" actions={<Link className="text-xs text-accent" href={`/history?campaign=${id}`}>Full history</Link>} />
            {recent.length ? (
              <Table><thead><tr><Th>When</Th><Th>Opportunity</Th><Th>Location</Th><Th>Status</Th></tr></thead><tbody>
                {recent.map((h) => (
                  <Tr key={h.id}><Td className="text-xs whitespace-nowrap">{fmtDateTime(h.occurredAt, s.timeZone)}</Td><Td>{h.opportunityName}</Td>
                    <Td className="text-muted">{[h.cityName, h.stateName].filter(Boolean).join(", ")}</Td><Td><Badge tone={POST_STATUS[h.status].tone}>{POST_STATUS[h.status].label}</Badge></Td></Tr>
                ))}
              </tbody></Table>
            ) : <Empty>No posting activity yet.</Empty>}
          </Card>
          <div className="space-y-4">
            <Card>
              <CardHeader title="Where" />
              <div className="p-4 text-sm space-y-2">
                <div><span className="text-muted">States:</span> {c!.states.map((x) => x.state.name).join(", ") || "—"}</div>
                <div><span className="text-muted">Cities:</span> {c!.cities.map((x) => `${x.city.name}, ${x.city.state.abbreviation ?? ""}`).join(" · ") || "—"}</div>
              </div>
            </Card>
            <Card>
              <CardHeader title="Posted by city" />
              {byCity.length ? <ul className="p-4 space-y-1 text-sm">{byCity.map((b) => <li key={`${b.cityName}-${b.stateName}`} className="flex justify-between"><span>{b.cityName ?? "Statewide"}, {b.stateName}</span><span className="tabular">{b._count}</span></li>)}</ul> : <Empty>Nothing posted yet.</Empty>}
            </Card>
            <Card>
              <CardHeader title="Templates" />
              {c!.templates.length ? <ul className="p-4 space-y-1 text-sm">{c!.templates.map((t) => <li key={t.postId}><Link className="hover:text-accent" href={`/post-builder/${t.postId}`}>{t.post.title}</Link></li>)}</ul> : <Empty>No templates assigned.</Empty>}
            </Card>
            {c!.notes ? <Card><CardHeader title="Notes" /><p className="whitespace-pre-wrap p-4 text-sm">{c!.notes}</p></Card> : null}
          </div>
        </div>
      </div>
    );
  }

  async function Opps() {
    const items = await prisma.campaignOpportunity.findMany({
      where: { campaignId: id }, include: { opportunity: { include: { city: true, state: true } } },
      orderBy: [{ opportunity: { state: { name: "asc" } } }, { opportunity: { name: "asc" } }],
    });
    return (
      <Card>
        <CardHeader title="Campaign opportunities" description="Links to master records. Removing one here does not change the master list." actions={<AddMatching campaignId={id} />} />
        {items.length ? (
          <CampaignOppTable campaignId={id} rows={items.map((i) => ({
            id: i.opportunityId, name: i.opportunity.name, place: [i.opportunity.city?.name, i.opportunity.state.abbreviation ?? i.opportunity.state.name].filter(Boolean).join(", "),
            type: i.opportunity.type, archived: i.opportunity.status === "ARCHIVED",
            badges: <span className="flex flex-wrap gap-1"><MembershipBadge value={i.opportunity.membershipStatus} /><ApprovalBadge kind="Join" value={i.opportunity.joinApproval} /><ApprovalBadge kind="Post" value={i.opportunity.postApproval} /></span>,
          }))} />
        ) : <Empty>No opportunities yet. Use “Add matching opportunities”, or select records in the Master List and choose “Add to campaign”.</Empty>}
      </Card>
    );
  }
}
