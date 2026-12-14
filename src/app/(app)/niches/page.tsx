import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm } from "@/components/ui/action-form";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { addNicheAction } from "./actions";
import { NicheDelete } from "./niche-delete";

export const metadata = { title: "Niches" };

export default async function NichesPage() {
  const me = await requireOwner();
  // Shared niches plus the member's own; counts are of the member's own groups only.
  const niches = await prisma.niche.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { opportunities: { where: { opportunity: { ownerId: me.id } } } } } },
  });
  const mine = niches.filter((n) => n.ownerId);
  const shared = niches.filter((n) => !n.ownerId);
  const row = (n: (typeof niches)[number]) => (
    <li key={n.id} className="flex items-center justify-between gap-2 px-4 py-1.5 text-sm">
      <Link href={`/my-list?niche=${n.id}`} className="hover:text-accent">{n.name} <span className="text-xs text-muted">({n._count.opportunities})</span></Link>
      {n.ownerId || me.isAdmin ? <NicheDelete id={n.id} name={n.name} shared={!n.ownerId} uses={n._count.opportunities} /> : null}
    </li>
  );
  return (
    <>
      <PageHeader title="Niches" description="Interests and audiences, like Dog lovers or Homeschooling, for niche marketing. Tag any group or page with niches, local or nationwide, then filter your lists, the Master List and posting sessions by niche." />
      <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 lg:grid-cols-2">
        <Card>
          <CardHeader title="Add a niche" description={me.isAdmin ? "Private niches are only for you; shared niches appear for every member." : "Your niches are private: only you see them."} />
          <ActionForm action={addNicheAction} resetOnSuccess className="flex flex-wrap gap-2 p-4">
            <Input name="name" placeholder="e.g. Beekeeping" required maxLength={80} className="w-64" aria-label="Niche name" />
            {me.isAdmin ? (
              <Select name="scope" defaultValue="shared" className="w-44" aria-label="Who sees it">
                <option value="shared">Shared with everyone</option><option value="private">Only me</option>
              </Select>
            ) : null}
            <Button type="submit">Add niche</Button>
          </ActionForm>
          <div className="border-t border-border">
            <CardHeader title={`My niches (${mine.length})`} />
            {mine.length ? <ul className="divide-y divide-border">{mine.map(row)}</ul> : <p className="px-4 pb-4 text-sm text-muted">None yet.</p>}
          </div>
        </Card>
        <Card>
          <CardHeader title={`Shared niches (${shared.length})`} actions={<Badge tone="gray">For all members</Badge>} />
          <ul className="divide-y divide-border">{shared.map(row)}</ul>
        </Card>
      </div>
      <p className="mt-4 text-xs text-muted">Tip: for groups that aren&apos;t tied to a town, choose the location <strong>Nationwide / online</strong>. Numbers show how many of your own groups and pages use each niche.</p>
    </>
  );
}
