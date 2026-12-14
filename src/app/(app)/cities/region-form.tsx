"use client";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { MultiSelect } from "@/components/multi-select";
import { saveRegionAction } from "./actions";

export function RegionFormInner({ regions, cityOptions }: {
  regions: { id: string; name: string; description: string | null; cityIds: string[] }[];
  cityOptions: { value: string; label: string; hint?: string }[];
}) {
  const editId = useSearchParams().get("editRegion");
  const r = regions.find((x) => x.id === editId);
  const action = saveRegionAction.bind(null, r?.id ?? null);
  return (
    <Card id="region-form">
      <CardHeader title={r ? `Edit region: ${r.name}` : "New region"} actions={r ? <Link className="text-xs text-accent" href="/cities">New instead</Link> : null} />
      <ActionForm key={r?.id ?? "new"} action={action} resetOnSuccess={!r} className="space-y-3 p-4">
        <Field label="Region name"><Input name="name" defaultValue={r?.name} required placeholder="e.g. Grayling area" /></Field>
        <Field label="Description"><Input name="description" defaultValue={r?.description ?? ""} /></Field>
        <Field group label="Cities in this region"><MultiSelect name="cityIds" options={cityOptions} defaultValues={r?.cityIds} /></Field>
        <Button type="submit">{r ? "Save region" : "Create region"}</Button>
      </ActionForm>
    </Card>
  );
}
