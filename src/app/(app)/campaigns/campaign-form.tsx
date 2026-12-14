"use client";
import { useRouter } from "next/navigation";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { MultiSelect } from "@/components/multi-select";
import type { Option } from "@/components/ui/combobox";
import type { ActionResult } from "@/lib/action";
import { CAMPAIGN_STATUS } from "@/lib/labels";

export type CampaignValues = {
  name: string; description: string; brandId: string; targetAudience: string; startDate: string; endDate: string; status: string;
  postingGoal: string; notes: string; businessName: string; website: string; offer: string; price: string; contactEmail: string;
  phone: string; callToAction: string; stateIds: string[]; cityIds: string[]; templateIds: string[];
};

export function CampaignForm({ initial, action, isNew, brands, states, cities, templates, regions }: {
  initial: CampaignValues; action: (p: ActionResult | null, fd: FormData) => Promise<ActionResult>; isNew: boolean;
  brands: Option[]; states: Option[]; cities: Option[]; templates: Option[]; regions: Option[];
}) {
  const router = useRouter();
  const sec = "rounded-lg border border-border bg-surface p-4 grid gap-3 sm:grid-cols-2";
  return (
    <ActionForm action={action} className="space-y-4" successHref={isNew ? "/campaigns/{id}" : undefined} onResult={(r) => { if (r.ok && !isNew) router.refresh(); }}>
      <section className={sec}>
        <Field label="Campaign name *" className="sm:col-span-2"><Input name="name" defaultValue={initial.name} required /></Field>
        <Field label="Brand"><Select name="brandId" defaultValue={initial.brandId}><option value="">— None —</option>{brands.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}</Select></Field>
        <Field label="Status"><Select name="status" defaultValue={initial.status}>{Object.entries(CAMPAIGN_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
        <Field label="Start date"><Input type="date" name="startDate" defaultValue={initial.startDate} /></Field>
        <Field label="End date"><Input type="date" name="endDate" defaultValue={initial.endDate} /></Field>
        <Field label="Posting goal (number of posts)"><Input name="postingGoal" inputMode="numeric" defaultValue={initial.postingGoal} /></Field>
        <Field label="Target audience"><Input name="targetAudience" defaultValue={initial.targetAudience} placeholder="e.g. Local restaurant owners" /></Field>
        <Field label="Description" className="sm:col-span-2"><Textarea name="description" rows={3} defaultValue={initial.description} /></Field>
      </section>
      <section className={sec}>
        <div className="sm:col-span-2"><h2 className="text-sm font-semibold">Where</h2><p className="text-xs text-muted">Pick states and cities, or add whole regions. Cities are linked, never copied.</p></div>
        <Field group label="States"><MultiSelect name="stateIds" options={states} defaultValues={initial.stateIds} /></Field>
        <Field group label="Cities"><MultiSelect name="cityIds" options={cities} defaultValues={initial.cityIds} /></Field>
        {regions.length ? <Field group label="Add all cities from regions" className="sm:col-span-2"><MultiSelect name="regionIds" options={regions} height="h-28" /></Field> : null}
      </section>
      <section className={sec}>
        <div className="sm:col-span-2"><h2 className="text-sm font-semibold">Template variable values</h2><p className="text-xs text-muted">Used for {"{{business_name}}"}, {"{{website}}"}, {"{{offer}}"} and the rest. Empty values fall back to the brand.</p></div>
        <Field label="Business name"><Input name="businessName" defaultValue={initial.businessName} /></Field>
        <Field label="Website"><Input name="website" type="url" defaultValue={initial.website} placeholder="https://" /></Field>
        <Field label="Offer"><Input name="offer" defaultValue={initial.offer} /></Field>
        <Field label="Price"><Input name="price" defaultValue={initial.price} placeholder="$99" /></Field>
        <Field label="Contact email"><Input name="contactEmail" type="email" defaultValue={initial.contactEmail} /></Field>
        <Field label="Phone"><Input name="phone" defaultValue={initial.phone} /></Field>
        <Field label="Call to action" className="sm:col-span-2"><Input name="callToAction" defaultValue={initial.callToAction} /></Field>
      </section>
      <section className={sec}>
        <Field group label="Post templates for this campaign"><MultiSelect name="templateIds" options={templates} defaultValues={initial.templateIds} height="h-40" /></Field>
        <Field label="Campaign notes"><Textarea name="notes" rows={8} defaultValue={initial.notes} /></Field>
      </section>
      <div className="flex justify-end"><Button type="submit">{isNew ? "Create campaign" : "Save campaign"}</Button></div>
    </ActionForm>
  );
}
