import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Button, LinkButton } from "@/components/ui/button";
import { updateCityAction } from "../actions";
import { CityDelete } from "./city-delete";

export default async function CityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const city = await prisma.city.findUnique({ where: { id }, include: { state: true, county: true, regions: { include: { region: true } } } });
  if (!city) notFound();
  const [groups, pages, dd] = await Promise.all([
    prisma.opportunity.count({ where: { cityId: id, status: "ACTIVE", type: "GROUP" } }),
    prisma.opportunity.count({ where: { cityId: id, status: "ACTIVE", type: "PAGE" } }),
    prisma.opportunity.count({ where: { cityId: id, status: "ACTIVE", type: "GROUP", joinApproval: "NO_APPROVAL", postApproval: "NO_APPROVAL" } }),
  ]);
  const update = updateCityAction.bind(null, id);
  const stat = (label: string, n: number, href: string) => (
    <Link href={href} className="rounded-lg border border-border bg-surface p-4 hover:border-accent">
      <div className="text-xs text-muted">{label}</div><div className="text-2xl font-semibold tabular">{n}</div>
    </Link>
  );
  return (
    <>
      <PageHeader title={`${city.name}, ${city.state.abbreviation ?? city.state.name}`}
        description={[city.county ? `${city.county.name} County` : null, city.regions.length ? `Regions: ${city.regions.map((r) => r.region.name).join(", ")}` : null].filter(Boolean).join(" · ") || undefined}
        actions={<LinkButton href={`/opportunities/new?state=${city.stateId}&city=${id}`}>Add opportunity here</LinkButton>} />
      <div className="grid gap-3 sm:grid-cols-3 mb-4">
        {stat("Groups", groups, `/groups?state=${city.stateId}&city=${id}`)}
        {stat("Pages", pages, `/pages?state=${city.stateId}&city=${id}`)}
        {stat("Down & Dirty", dd, `/down-and-dirty?state=${city.stateId}&city=${id}`)}
      </div>
      <Card className="max-w-xl">
        <CardHeader title="Edit city" actions={<CityDelete id={id} disabled={groups + pages > 0} />} />
        <ActionForm action={update} className="space-y-3 p-4">
          <Field label="City name"><Input name="name" defaultValue={city.name} required /></Field>
          <Field label="County"><Input name="county" defaultValue={city.county?.name ?? ""} /></Field>
          <Field label="Notes"><Textarea name="notes" defaultValue={city.notes ?? ""} /></Field>
          <Button type="submit">Save city</Button>
        </ActionForm>
      </Card>
    </>
  );
}
