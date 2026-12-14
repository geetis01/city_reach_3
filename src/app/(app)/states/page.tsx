import Link from "next/link";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Table, Th, Td, Tr } from "@/components/ui/table";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { createStateAction } from "../cities/actions";

export const metadata = { title: "States" };

export default async function StatesPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show } = await searchParams;
  const [states, countries, groupCounts, activeCounts] = await Promise.all([
    prisma.state.findMany({ orderBy: [{ country: { name: "asc" } }, { name: "asc" }], include: { country: true, _count: { select: { cities: true } } } }),
    prisma.country.findMany({ orderBy: { name: "asc" } }),
    prisma.opportunity.groupBy({ by: ["stateId", "type"], where: { status: "ACTIVE" }, _count: true }),
    prisma.opportunity.groupBy({ by: ["stateId"], where: { status: "ACTIVE", type: "GROUP", joinApproval: "NO_APPROVAL", postApproval: "NO_APPROVAL" }, _count: true }),
  ]);
  const counts = new Map<string, { g: number; p: number; dd: number }>();
  for (const r of groupCounts) {
    const c = counts.get(r.stateId) ?? { g: 0, p: 0, dd: 0 };
    if (r.type === "GROUP") c.g += r._count; else c.p += r._count;
    counts.set(r.stateId, c);
  }
  for (const r of activeCounts) { const c = counts.get(r.stateId) ?? { g: 0, p: 0, dd: 0 }; c.dd = r._count; counts.set(r.stateId, c); }
  const list = show === "all" ? states : states.filter((s) => (counts.get(s.id)?.g ?? 0) + (counts.get(s.id)?.p ?? 0) > 0 || s._count.cities > 0);

  return (
    <>
      <PageHeader title="States" description="Country → State → City → Group or Page. Counts include active records only." />
      <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 xl:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader title={`${list.length} ${show === "all" ? "states" : "states in use"}`}
            actions={<Link className="text-xs text-accent hover:underline" href={show === "all" ? "/states" : "/states?show=all"}>{show === "all" ? "Show states in use" : "Show all states"}</Link>} />
          <Table>
            <thead><tr><Th>State</Th><Th>Country</Th><Th className="text-right">Cities</Th><Th className="text-right">Groups</Th><Th className="text-right">Pages</Th><Th className="text-right">Total</Th><Th className="text-right">Down & Dirty</Th></tr></thead>
            <tbody>
              {list.map((s) => {
                const c = counts.get(s.id) ?? { g: 0, p: 0, dd: 0 };
                return (
                  <Tr key={s.id}>
                    <Td><Link href={`/states/${s.id}`} className="font-medium hover:text-accent">{s.name}</Link> <span className="text-muted text-xs">{s.abbreviation}</span></Td>
                    <Td className="text-muted">{s.country.name}</Td>
                    <Td className="text-right tabular">{s._count.cities}</Td>
                    <Td className="text-right tabular">{c.g}</Td>
                    <Td className="text-right tabular">{c.p}</Td>
                    <Td className="text-right tabular font-semibold"><Link className="hover:text-accent" href={`/master-list?state=${s.id}`}>{c.g + c.p}</Link></Td>
                    <Td className="text-right tabular"><Link className="hover:text-accent" href={`/down-and-dirty?state=${s.id}`}>{c.dd}</Link></Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </Card>
        <Card className="self-start">
          <CardHeader title="Add a state or province" />
          <ActionForm action={createStateAction} resetOnSuccess className="space-y-3 p-4">
            <Field label="Name"><Input name="name" required /></Field>
            <Field label="Abbreviation"><Input name="abbreviation" maxLength={6} /></Field>
            <Field label="Country"><Select name="countryId" defaultValue={countries.find((c) => c.code === "US")?.id}>
              {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
            <details className="text-sm">
              <summary className="cursor-pointer text-xs text-accent">Add to a new country</summary>
              <div className="mt-2 grid grid-cols-[1fr_80px] gap-2">
                <Field label="Country name"><Input name="countryName" /></Field>
                <Field label="Code"><Input name="countryCode" maxLength={3} placeholder="CA" /></Field>
              </div>
            </details>
            <Button type="submit">Add state</Button>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
