import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { rawPrisma } from "@/lib/db";
import { proProgress } from "@/lib/earned-pro";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProProgress } from "@/components/pro-progress";
import { SUPPORT_EMAIL } from "@/lib/site";
import { ClaimForm } from "./claim-form";

export const metadata = { title: "Earn Pro" };

export default async function EarnProPage() {
  const me = await requireOwner();
  const p = await proProgress(me);
  const shared = p.earned ? await rawPrisma.opportunity.count({ where: { ownerId: null, contributedById: me.id } }) : 0;
  return (
    <>
      <PageHeader title="Earn free Pro"
        description="Pro is free for members who use City Reach. Build your Down & Dirty list, share it on the Master List, and get full access to everyone else's."
        actions={p.pro ? <Badge tone="green">Pro</Badge> : p.pending ? <Badge tone="yellow">Claim under review</Badge> : <Badge tone="gray">Beginner</Badge>} />

      {p.pro ? (
        <Card className="mb-4 p-4 text-sm">
          {p.earned
            ? <><strong>You earned Pro. Thank you!</strong> Your Down &amp; Dirty groups are shared on the Master List automatically whenever you add or update them. {shared.toLocaleString("en-US")} Master List {shared === 1 ? "entry was" : "entries were"} added by you.</>
            : <><strong>You have Pro.</strong> The Master List and Niche Down &amp; Dirty are fully open to you.</>}
        </Card>
      ) : (
        <ProProgress p={p} className="mb-4" />
      )}

      {p.declinedAt ? (
        <Card className="mb-4 border-red-500/40 p-4 text-sm">
          <strong>Your last claim wasn&apos;t approved.</strong>{p.declineNote ? <> Reason: {p.declineNote}</> : null} Fix the groups mentioned and claim again when you&apos;re ready.
        </Card>
      ) : null}

      {p.eligible ? (
        <Card className="mb-4">
          <CardHeader title="Claim your free Pro account" description="An admin checks a few of your groups, then turns on Pro. You'll get an email." />
          <ClaimForm count={p.count} />
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 lg:grid-cols-2">
        <Card>
          <CardHeader title="How to qualify" />
          <ol className="list-decimal space-y-2 px-8 pb-4 text-sm">
            <li>Find groups with <Link className="text-accent underline" href="/discovery">Discovery</Link> and save them to <Link className="text-accent underline" href="/my-list">My Groups &amp; Pages</Link>.</li>
            <li>Join each group on Facebook and read its rules.</li>
            <li>Record <strong>Joining approval</strong> and <strong>Posting approval</strong> as <Badge tone="green" dot>No approval</Badge> only when you&apos;ve confirmed it. Those groups appear in your <Link className="text-accent underline" href="/down-and-dirty">Down &amp; Dirty</Link> list.</li>
            <li>When your Down &amp; Dirty list reaches <strong>{p.threshold}</strong> groups, claim Pro on this page.</li>
          </ol>
          <p className="px-4 pb-4 text-xs text-muted">Only Facebook groups count, once each, and only while they&apos;re active (not archived). Groups marked &ldquo;Not checked&rdquo; never count.</p>
        </Card>
        <Card>
          <CardHeader title="What gets shared" />
          <div className="space-y-2 px-4 pb-4 text-sm">
            <p><strong>Shared on the Master List:</strong> each Down &amp; Dirty group&apos;s name, Facebook link, place, category, niches, size, approvals and posting rules, now and as you add or update groups.</p>
            <p><strong>Always private to you:</strong> your membership status, favorites, notes, posts, campaigns and posting history.</p>
            <p>A group that&apos;s already on the Master List isn&apos;t duplicated, and its details are only refreshed when you checked it more recently. Removing a group from your own list doesn&apos;t remove it from the Master List.</p>
          </div>
        </Card>
      </div>
      <p className="mt-4 text-xs text-muted">Questions? Email <a className="text-accent underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
    </>
  );
}
