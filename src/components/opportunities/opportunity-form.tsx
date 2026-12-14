"use client";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ActionForm } from "@/components/ui/action-form";
import { Combobox, type Option } from "@/components/ui/combobox";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { APPROVAL, MEMBERSHIP, TRI, TRI_FIELDS } from "@/lib/labels";
import { WEEKDAYS } from "@/lib/eligibility";
import type { ActionResult } from "@/lib/action";
import type { OppFormValues } from "./form-values";
import { checkUrlAction } from "@/app/(app)/master-list/actions";
import { createCityAction } from "@/app/(app)/cities/actions";
import { useStateCities } from "@/components/use-state-cities";
import { MultiSelect } from "@/components/multi-select";

type Props = {
  initial: OppFormValues;
  action: (prev: ActionResult | null, fd: FormData) => Promise<ActionResult>;
  states: Option[];
  cities: (Option & { stateId: string })[];
  counties: (Option & { stateId: string })[];
  categories: Option[];
  niches: Option[];
  submitLabel: string;
};

function Section({ title, children, desc }: { title: string; children: React.ReactNode; desc?: string }) {
  return (
    <section className="rounded-lg border border-border bg-surface">
      <div className="border-b border-border px-4 py-2.5">
        <h2 className="text-sm font-semibold">{title}</h2>
        {desc ? <p className="text-xs text-muted">{desc}</p> : null}
      </div>
      <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  );
}

export function OpportunityForm({ initial, action, states, cities: initialCities, counties, categories, niches, submitLabel }: Props) {
  const router = useRouter();
  const [stateId, setStateId] = useState(initial.stateId);
  const [cityId, setCityId] = useState(initial.cityId);
  const [type, setType] = useState(initial.type);
  const [cities, setCities] = useState(initialCities);
  const [url, setUrl] = useState(initial.url);
  const [urlInfo, setUrlInfo] = useState<{ valid: boolean; normalized?: string; error?: string; duplicate?: { id: string; name: string } | null } | null>(null);
  const [newCity, setNewCity] = useState("");
  const [cityMsg, setCityMsg] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!url.trim()) { setUrlInfo(null); return; }
    const t = setTimeout(async () => setUrlInfo(await checkUrlAction(url, initial.id)), 400);
    return () => clearTimeout(t);
  }, [url, initial.id]);

  const stateCities = useStateCities(stateId, cities);
  const stateCounties = counties.filter((c) => c.stateId === stateId);

  return (
    <ActionForm action={action} className="space-y-4" successHref={initial.id ? undefined : "/opportunities/{id}"}
      onResult={(r) => { if (r.ok && initial.id) router.refresh(); }}>
      <Section title="Identity">
        <Field label="Group or page name *" className="sm:col-span-2" htmlFor="o-name">
          <Input id="o-name" name="name" required defaultValue={initial.name} maxLength={300} />
        </Field>
        <Field label="Opportunity type *" htmlFor="o-type">
          <Select id="o-type" name="type" value={type} onChange={(e) => setType(e.target.value as "GROUP" | "PAGE")}>
            <option value="GROUP">Group</option><option value="PAGE">Page</option>
          </Select>
        </Field>
        <Field label="Facebook URL *" className="sm:col-span-2" htmlFor="o-url"
          hint={urlInfo ? (urlInfo.valid ? (urlInfo.duplicate
            ? <span className="text-red-500">Already saved as <Link className="underline" href={`/opportunities/${urlInfo.duplicate.id}`}>{urlInfo.duplicate.name}</Link>.</span>
            : <span className="text-emerald-600 dark:text-emerald-400">Unique · matches as {urlInfo.normalized}</span>)
            : <span className="text-red-500">{urlInfo.error}</span>) : "Paste the group or page address. Equivalent URL variations are detected as duplicates."}>
          <Input id="o-url" name="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.facebook.com/groups/…" />
        </Field>
        <Field label="Category" htmlFor="o-cat"><Combobox id="o-cat" name="categoryId" options={categories} defaultValue={initial.categoryId} emptyLabel="Uncategorized" /></Field>
        <Field group label="Niches (interests or audiences)" hint="Optional. Add your own on the Niches screen." className="sm:col-span-2 lg:col-span-3"><MultiSelect name="nicheIds" options={niches} defaultValues={initial.nicheIds} height="h-36" /></Field>
        <Field label="Member / follower count" htmlFor="o-mem" hint="Leave empty if not verified.">
          <Input id="o-mem" name="memberCount" inputMode="numeric" defaultValue={initial.memberCount} />
        </Field>
        <Field label="Last verified" htmlFor="o-ver"><Input id="o-ver" type="date" name="lastVerifiedAt" defaultValue={initial.lastVerifiedAt} /></Field>
        <label className="flex items-center gap-2 text-sm self-end pb-2"><input type="checkbox" name="isFavorite" defaultChecked={initial.isFavorite} className="accent-[var(--accent)]" /> Favorite</label>
      </Section>

      <Section title="Location" desc="Country is set from the state.">
        <Field label="State *"><Combobox name="stateId" options={states} value={stateId} onChange={(v) => { setStateId(v); setCityId(""); }} allowEmpty={false} required /></Field>
        <Field label="City"><Combobox name="cityId" options={stateCities} value={cityId} onChange={setCityId} emptyLabel="No specific city" /></Field>
        <Field label="County" hint="Filled from the city when left empty."><Combobox name="countyId" options={stateCounties} defaultValue={initial.countyId} emptyLabel="—" /></Field>
        <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-end gap-2">
          <Field label="Add a city to this state" htmlFor="o-newcity"><Input id="o-newcity" value={newCity} onChange={(e) => setNewCity(e.target.value)} placeholder="City name" className="w-56" /></Field>
          <Button type="button" variant="secondary" disabled={!stateId || !newCity.trim() || pending} onClick={() => start(async () => {
            const r = await createCityAction(stateId, newCity);
            if (r.ok && r.id) {
              setCities((cs) => cs.some((c) => c.value === r.id) ? cs : [...cs, { value: r.id!, label: newCity.trim(), hint: "", stateId }].sort((a, b) => a.label.localeCompare(b.label)));
              setCityId(r.id); setNewCity(""); setCityMsg(r.message ?? "");
            } else setCityMsg(r.error ?? "");
          })}>Add city</Button>
          {cityMsg ? <span className="text-xs text-muted pb-2">{cityMsg}</span> : null}
        </div>
      </Section>

      <Section title="Membership & approvals" desc="Green = no approval · Red = approval required · Yellow = not checked · Gray = not applicable.">
        <Field label="Membership status"><Select name="membershipStatus" defaultValue={initial.membershipStatus}>
          {Object.entries(MEMBERSHIP).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
        <Field label="Joining approval"><Select name="joinApproval" defaultValue={initial.joinApproval}>
          {Object.entries(APPROVAL).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
        <Field label="Posting approval"><Select name="postApproval" defaultValue={initial.postApproval}>
          {Object.entries(APPROVAL).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
      </Section>

      <Section title="What the rules allow" desc="Leave “Unknown” until you have read the group rules.">
        {TRI_FIELDS.map(([k, label]) => (
          <Field key={k} label={label}><Select name={k} defaultValue={initial[k]}>
            {Object.entries(TRI).map(([v, t]) => <option key={v} value={v}>{t.label}</option>)}</Select></Field>
        ))}
      </Section>

      <Section title="Posting restrictions">
        <fieldset className="sm:col-span-2 lg:col-span-3">
          <legend className="text-xs font-medium text-muted mb-1">Allowed posting days (leave all unchecked if the rules don&apos;t restrict days)</legend>
          <div className="flex flex-wrap gap-3">
            {WEEKDAYS.map((d, i) => (
              <label key={d} className="flex items-center gap-1.5 text-sm"><input type="checkbox" name="allowedPostingDays" value={i} defaultChecked={initial.allowedPostingDays.includes(i)} className="accent-[var(--accent)]" />{d}</label>
            ))}
          </div>
        </fieldset>
        <Field label="Minimum days between posts" hint="From the group rules. Empty = use the default interval in Settings." htmlFor="o-min">
          <Input id="o-min" name="minDaysBetweenPosts" inputMode="numeric" defaultValue={initial.minDaysBetweenPosts} />
        </Field>
        <Field label="Posting frequency note" className="sm:col-span-2" htmlFor="o-fn"><Input id="o-fn" name="postingFrequencyNote" defaultValue={initial.postingFrequencyNote} placeholder="e.g. Promo posts on Saturdays only" /></Field>
        <Field label="Group rules" className="sm:col-span-2 lg:col-span-3" htmlFor="o-rules"><Textarea id="o-rules" name="groupRules" rows={5} defaultValue={initial.groupRules} placeholder="Paste or summarize the group's rules" /></Field>
        {type === "PAGE" ? (
          <Field label="Meta Page ID (optional)" hint="Only for pages you manage, to publish through Meta's official API." htmlFor="o-meta">
            <Input id="o-meta" name="metaPageId" inputMode="numeric" defaultValue={initial.metaPageId} />
          </Field>
        ) : null}
      </Section>

      <Section title="Notes">
        <Field label="Personal notes" className="sm:col-span-2 lg:col-span-3" htmlFor="o-notes"><Textarea id="o-notes" name="notes" rows={4} defaultValue={initial.notes} /></Field>
      </Section>

      <div className="sticky bottom-0 z-10 -mx-4 lg:-mx-6 flex justify-end gap-2 border-t border-border bg-bg/95 px-4 lg:px-6 py-3 backdrop-blur">
        <Button type="button" variant="ghost" onClick={() => router.back()}>Cancel</Button>
        <Button type="submit" disabled={!!urlInfo?.duplicate}>{submitLabel}</Button>
      </div>
    </ActionForm>
  );
}
