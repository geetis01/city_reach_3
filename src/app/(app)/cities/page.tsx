import Link from "next/link";
import { prisma } from "@/lib/db";
import { getRefData } from "@/lib/refdata";
import { getSettings } from "@/lib/settings";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Table, Th, Td, Tr, Empty } from "@/components/ui/table";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { createCityFormAction } from "./actions";
import { RegionFormInner } from "./region-form";
import { RegionDelete } from "./region-delete";

export const metadata = { title: "Cities" };

export default async function CitiesPage({ searchParams }: { searchParams: Promise<{ state?: string; q?: string }> }) {
  const sp = await searchParams;
  const s = await getSettings();
  const ref = await getRefData();
  const stateId = sp.state ?? "";
  const q = sp.q?.trim();
  const [cities, counts, regions] = await Promise.all([
    prisma.city.findMany({
      where: { ...(stateId ? { stateId } : {}), ...(q ? { name: { contains: q, mode: "insensitive" } } : {}) },
      orderBy: [{ state: { name: "asc" } }, { name: "asc" }], include: { state: true, county: true, regions: { include: { region: true } } }, take: 1000,
    }),
    prisma.opportunity.groupBy({ by: ["cityId"], where: { status: "ACTIVE", cityId: { not: null } }, _count: true }),
    prisma.region.findMany({ orderBy: { name: "asc" }, include: { cities: { include: { city: { include: { state: true } } } } } }),
  ]);
  const byCity = new Map(counts.map((c) => [c.cityId!, c._count]));
  const regionCount = (ids: string[]) => ids.reduce((n, id) => n + (byCity.get(id) ?? 0), 0);

  return (
    <>
      <PageHeader title="Cities" description="Cities and regions. A region groups nearby communities for campaigns without copying any records." />
      <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Card>
            <CardHeader title={`${cities.length} cities`} actions={
              <form className="flex gap-2" action="/cities">
                <Select name="state" defaultValue={stateId} className="h-8 w-44" aria-label="State"><option value="">All states</option>
                  {ref.states.map((st) => <option key={st.id} value={st.id}>{st.name}</option>)}</Select>
                <Input name="q" defaultValue={q} placeholder="City name" className="h-8 w-40" aria-label="City name" />
                <Button size="sm" variant="secondary">Filter</Button>
              </form>} />
            {cities.length ? (
              <Table>
                <thead><tr><Th>City</Th><Th>County</Th><Th>State</Th><Th>Regions</Th><Th className="text-right">Opportunities</Th></tr></thead>
                <tbody>{cities.map((c) => (
                  <Tr key={c.id}>
                    <Td><Link className="font-medium hover:text-accent" href={`/cities/${c.id}`}>{c.name}</Link></Td>
                    <Td className="text-muted">{c.county?.name ?? "—"}</Td>
                    <Td>{c.state.abbreviation ?? c.state.name}</Td>
                    <Td className="text-xs text-muted">{c.regions.map((r) => r.region.name).join(", ") || "—"}</Td>
                    <Td className="text-right tabular"><Link className="hover:text-accent" href={`/master-list?state=${c.stateId}&city=${c.id}`}>{byCity.get(c.id) ?? 0}</Link></Td>
                  </Tr>
                ))}</tbody>
              </Table>
            ) : <Empty>No cities match.</Empty>}
          </Card>
          <Card>
            <CardHeader title="Regions" description="Use a region to target a city and its neighbors together." />
            {regions.length ? (
              <Table>
                <thead><tr><Th>Region</Th><Th>Cities</Th><Th className="text-right">Opportunities</Th><Th /></tr></thead>
                <tbody>{regions.map((r) => (
                  <Tr key={r.id}>
                    <Td className="font-medium">{r.name}{r.description ? <div className="text-xs text-muted">{r.description}</div> : null}</Td>
                    <Td className="text-xs">{r.cities.map((c) => `${c.city.name}, ${c.city.state.abbreviation ?? ""}`).join(" · ")}</Td>
                    <Td className="text-right tabular"><Link className="hover:text-accent" href={`/master-list?region=${r.id}`}>{regionCount(r.cities.map((c) => c.cityId))}</Link></Td>
                    <Td className="text-right whitespace-nowrap"><Link className="text-xs text-accent mr-2" href={`/cities?editRegion=${r.id}#region-form`}>Edit</Link><RegionDelete id={r.id} name={r.name} /></Td>
                  </Tr>
                ))}</tbody>
              </Table>
            ) : <Empty>No regions yet.</Empty>}
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader title="Add city" />
            <ActionForm action={createCityFormAction} resetOnSuccess className="space-y-3 p-4">
              <Field label="State"><Select name="stateId" defaultValue={stateId || s.defaultStateId || ""} required>
                {ref.states.map((st) => <option key={st.id} value={st.id}>{st.name}</option>)}</Select></Field>
              <Field label="City name"><Input name="name" required /></Field>
              <Field label="County (optional)"><Input name="county" /></Field>
              <Button type="submit">Add city</Button>
            </ActionForm>
          </Card>
          <RegionFormInner regions={regions.map((r) => ({ id: r.id, name: r.name, description: r.description, cityIds: r.cities.map((c) => c.cityId) }))} cityOptions={ref.cityOptions} />
        </div>
      </div>
    </>
  );
}

