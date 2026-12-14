import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Table, Th, Td, Tr, Empty } from "@/components/ui/table";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input } from "@/components/ui/input";
import { Button, LinkButton } from "@/components/ui/button";
import { createCityFormAction, updateStateAction } from "../../cities/actions";

export default async function StatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const state = await prisma.state.findUnique({ where: { id }, include: { country: true } });
  if (!state) notFound();
  const [cities, counts, noCity] = await Promise.all([
    prisma.city.findMany({ where: { stateId: id }, orderBy: { name: "asc" }, include: { county: true } }),
    prisma.opportunity.groupBy({ by: ["cityId", "type"], where: { stateId: id, status: "ACTIVE" }, _count: true }),
    prisma.opportunity.count({ where: { stateId: id, cityId: null, status: "ACTIVE" } }),
  ]);
  const by = new Map<string, { g: number; p: number }>();
  for (const r of counts) if (r.cityId) {
    const c = by.get(r.cityId) ?? { g: 0, p: 0 };
    if (r.type === "GROUP") c.g += r._count; else c.p += r._count;
    by.set(r.cityId, c);
  }
  const update = updateStateAction.bind(null, id);
  return (
    <>
      <PageHeader title={state.name} description={`${state.country.name} · ${cities.length} cities`}
        actions={<><LinkButton variant="secondary" href={`/master-list?state=${id}`}>View opportunities</LinkButton><LinkButton href={`/opportunities/new?state=${id}`}>Add opportunity</LinkButton></>} />
      <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 xl:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader title="Cities" description={noCity ? `${noCity} statewide opportunities have no specific city.` : undefined} />
          {cities.length ? (
            <Table>
              <thead><tr><Th>City</Th><Th>County</Th><Th className="text-right">Groups</Th><Th className="text-right">Pages</Th><Th className="text-right">Total</Th></tr></thead>
              <tbody>{cities.map((c) => {
                const n = by.get(c.id) ?? { g: 0, p: 0 };
                return (
                  <Tr key={c.id}>
                    <Td><Link href={`/cities/${c.id}`} className="font-medium hover:text-accent">{c.name}</Link></Td>
                    <Td className="text-muted">{c.county?.name ?? "—"}</Td>
                    <Td className="text-right tabular">{n.g}</Td><Td className="text-right tabular">{n.p}</Td>
                    <Td className="text-right tabular font-semibold"><Link className="hover:text-accent" href={`/master-list?state=${id}&city=${c.id}`}>{n.g + n.p}</Link></Td>
                  </Tr>
                );
              })}</tbody>
            </Table>
          ) : <Empty>No cities yet.</Empty>}
        </Card>
        <div className="space-y-4">
          <Card>
            <CardHeader title="Add city" />
            <ActionForm action={createCityFormAction} resetOnSuccess className="space-y-3 p-4">
              <input type="hidden" name="stateId" value={id} />
              <Field label="City name"><Input name="name" required /></Field>
              <Field label="County (optional)"><Input name="county" /></Field>
              <Button type="submit">Add city</Button>
            </ActionForm>
          </Card>
          <Card>
            <CardHeader title="Edit state" />
            <ActionForm action={update} className="space-y-3 p-4">
              <Field label="Name"><Input name="name" defaultValue={state.name} required /></Field>
              <Field label="Abbreviation"><Input name="abbreviation" defaultValue={state.abbreviation ?? ""} /></Field>
              <Button type="submit" variant="secondary">Save</Button>
            </ActionForm>
          </Card>
        </div>
      </div>
    </>
  );
}
