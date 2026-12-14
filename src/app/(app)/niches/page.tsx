import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { rawPrisma } from "@/lib/db";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm } from "@/components/ui/action-form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { addNicheAction } from "./actions";
import { NicheDelete } from "./niche-delete";

export const metadata = { title: "Niches" };

export default async function NichesPage() {
  const me = await requireOwner();
  // The shared niche list. Counts are of the signed-in member's own groups only.
  const niches = await rawPrisma.niche.findMany({
    where: { ownerId: null },
    orderBy: { name: "asc" },
    include: { _count: { select: { opportunities: { where: { opportunity: { ownerId: me.id } } } } } },
  });
  // Admins see who added each niche, so they can tidy up the list.
  const adders = me.isAdmin
    ? new Map((await rawPrisma.user.findMany({ where: { id: { in: niches.map((n) => n.createdById).filter((x): x is string => !!x) } }, select: { id: true, username: true } })).map((u) => [u.id, u.username]))
    : new Map<string, string>();
  const added = niches.filter((n) => n.createdById === me.id).length;
  return (
    <>
      <PageHeader title="Niches" description="Interests and audiences, like Dog lovers or Homeschooling, for niche marketing. Tag any group or page with niches, local or nationwide, then filter your lists, the Master List and posting sessions by niche." />
      <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 lg:grid-cols-3">
        <Card className="lg:col-span-1 self-start">
          <CardHeader title="Add a niche" description="New niches join the shared niche list right away, so every member can pick them for their groups." />
          <ActionForm action={addNicheAction} resetOnSuccess className="flex flex-wrap gap-2 p-4">
            <Input name="name" placeholder="e.g. Beekeeping" required minLength={2} maxLength={80} className="w-64" aria-label="Niche name" />
            <Button type="submit">Add niche</Button>
          </ActionForm>
          <p className="px-4 pb-4 text-xs text-muted">
            Check the list first: names that already exist, in any letter case, aren&apos;t added twice.
            {added ? ` You've added ${added}.` : ""} You can delete a niche you added while no one else uses it.
          </p>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title={`Niche list (${niches.length})`} actions={<Badge tone="gray">Shared with all members</Badge>} />
          <ul className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-y-0">
            {niches.map((n) => (
              <li key={n.id} className="flex items-center justify-between gap-2 border-border px-4 py-1.5 text-sm sm:border-b">
                <span className="min-w-0 truncate">
                  <Link href={`/my-list?niche=${n.id}`} className="hover:text-accent">{n.name}</Link>{" "}
                  <span className="text-xs text-muted">({n._count.opportunities})</span>
                  {n.createdById === me.id ? <> <Badge tone="blue">Added by you</Badge></> : null}
                  {me.isAdmin && n.createdById && n.createdById !== me.id ? <span className="ml-1 text-xs text-muted">by {adders.get(n.createdById) ?? "a deleted member"}</span> : null}
                </span>
                {me.isAdmin || n.createdById === me.id ? <NicheDelete id={n.id} name={n.name} uses={n._count.opportunities} /> : null}
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <p className="mt-4 text-xs text-muted">
        Numbers show how many of your own groups and pages use each niche. For groups that aren&apos;t tied to a town, choose the location <strong>Nationwide / online</strong>.
        Pro members can browse ready-to-post niche groups in <Link className="text-accent underline" href="/niche-down-and-dirty">Niche Down &amp; Dirty</Link>.
      </p>
    </>
  );
}
