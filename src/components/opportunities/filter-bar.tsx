"use client";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { X } from "lucide-react";
import { Combobox, type Option } from "@/components/ui/combobox";
import { Input, Select, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { APPROVAL, MEMBERSHIP, TRI_FIELDS } from "@/lib/labels";
import { useStateCities, type CityOption } from "@/components/use-state-cities";
import { savePresetAction, deletePresetAction } from "@/app/(app)/master-list/actions";

export type FilterOptions = {
  states: Option[];
  cities: (Option & { stateId: string })[];
  categories: Option[];
  niches: Option[];
  campaigns: Option[];
  brands: Option[];
  regions: Option[];
};

/** Controls that a screen fixes (e.g. type=GROUP on the Groups screen) are hidden. */
export function FilterBar({ options, hide = [], presets, scope, showPromo }: {
  options: FilterOptions; hide?: string[]; presets: { id: string; name: string; query: string }[]; scope: string; showPromo?: boolean;
}) {
  const sp = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [state, setState] = useState(sp.get("state") ?? "");
  const [city, setCity] = useState(sp.get("city") ?? "");
  const [presetName, setPresetName] = useState("");
  const [showSave, setShowSave] = useState(false);
  const [more, setMore] = useState(Boolean(sp.get("campaign") || sp.get("brand") || sp.get("region") || sp.get("promo") || sp.get("status")));
  const cityOpts = useStateCities(state, options.cities as CityOption[]);
  const promo = new Set((sp.get("promo") ?? "").split(",").filter(Boolean));
  const show = (k: string) => !hide.includes(k);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const p = new URLSearchParams();
    const promoVals = fd.getAll("promo").map(String);
    fd.delete("promo");
    for (const [k, v] of fd.entries()) if (String(v)) p.set(k, String(v));
    if (promoVals.length) p.set("promo", promoVals.join(","));
    for (const k of ["sort", "dir", "size"]) { const v = sp.get(k); if (v) p.set(k, v); }
    start(() => router.push(`${pathname}?${p}`));
  }

  const activeCount = [...sp.keys()].filter((k) => !["sort", "dir", "page", "size"].includes(k)).length;

  return (
    <form onSubmit={submit} className="border-b border-border p-3 space-y-3" role="search" aria-label="Filter opportunities">
      <div className="grid gap-2 grid-cols-2 md:grid-cols-4 xl:grid-cols-9">
        <div className="col-span-2">
          <Label htmlFor="f-q">Search</Label>
          <Input id="f-q" name="q" defaultValue={sp.get("q") ?? ""} placeholder="Name, URL, notes, campaign, brand…" />
        </div>
        {show("state") ? (
          <div><Label>State</Label><Combobox name="state" options={options.states} value={state} onChange={(v) => { setState(v); setCity(""); }} emptyLabel="All states" /></div>
        ) : null}
        {show("city") ? (
          <div><Label>City</Label><Combobox name="city" options={cityOpts} value={city} onChange={setCity} emptyLabel="All cities" /></div>
        ) : null}
        {show("category") ? (
          <div><Label>Category</Label><Combobox name="category" options={[{ value: "none", label: "Uncategorized" }, ...options.categories]} defaultValue={sp.get("category") ?? ""} emptyLabel="All categories" /></div>
        ) : null}
        {show("niche") ? (
          <div><Label>Niche</Label><Combobox name="niche" options={options.niches} defaultValue={sp.get("niche") ?? ""} emptyLabel="All niches" /></div>
        ) : null}
        {show("type") ? (
          <div><Label htmlFor="f-type">Type</Label>
            <Select id="f-type" name="type" defaultValue={sp.get("type") ?? ""}><option value="">All types</option><option value="GROUP">Groups</option><option value="PAGE">Pages</option></Select>
          </div>
        ) : null}
        {show("membership") ? (
          <div><Label htmlFor="f-mem">Membership</Label>
            <Select id="f-mem" name="membership" defaultValue={sp.get("membership") ?? ""}><option value="">Any</option>
              {Object.entries(MEMBERSHIP).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
          </div>
        ) : null}
        {show("joinApproval") ? (
          <div><Label htmlFor="f-ja">Join approval</Label>
            <Select id="f-ja" name="joinApproval" defaultValue={sp.get("joinApproval") ?? ""}><option value="">Any</option>
              {Object.entries(APPROVAL).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
          </div>
        ) : null}
        {show("postApproval") ? (
          <div><Label htmlFor="f-pa">Post approval</Label>
            <Select id="f-pa" name="postApproval" defaultValue={sp.get("postApproval") ?? ""}><option value="">Any</option>
              {Object.entries(APPROVAL).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
          </div>
        ) : null}
      </div>

      {more ? (
        <div className="grid gap-2 grid-cols-2 md:grid-cols-4 xl:grid-cols-8">
          <div><Label>Campaign</Label><Combobox name="campaign" options={options.campaigns} defaultValue={sp.get("campaign") ?? ""} emptyLabel="Any campaign" /></div>
          <div><Label>Brand</Label><Combobox name="brand" options={options.brands} defaultValue={sp.get("brand") ?? ""} emptyLabel="Any brand" /></div>
          <div><Label>Region</Label><Combobox name="region" options={options.regions} defaultValue={sp.get("region") ?? ""} emptyLabel="Any region" /></div>
          {show("status") ? (
            <div><Label htmlFor="f-st">Record status</Label>
              <Select id="f-st" name="status" defaultValue={sp.get("status") ?? ""}><option value="">Active</option><option value="ARCHIVED">Archived</option><option value="ALL">All</option></Select>
            </div>
          ) : null}
          {showPromo || show("promo") ? (
            <fieldset className="col-span-2 md:col-span-4">
              <legend className="text-xs font-medium text-muted mb-1">Content confirmed as allowed</legend>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {TRI_FIELDS.map(([k, label]) => (
                  <label key={k} className="flex items-center gap-1.5 text-sm"><input type="checkbox" name="promo" value={k} defaultChecked={promo.has(k)} className="accent-[var(--accent)]" />{label}</label>
                ))}
              </div>
            </fieldset>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {show("toggles") ? (
          <>
            <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" name="eligible" value="1" defaultChecked={sp.get("eligible") === "1"} className="accent-[var(--accent)]" />Eligible today</label>
            {show("favorite") ? <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" name="favorite" value="1" defaultChecked={sp.get("favorite") === "1"} className="accent-[var(--accent)]" />Favorites</label> : null}
            {show("downDirty") ? <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" name="downDirty" value="1" defaultChecked={sp.get("downDirty") === "1"} className="accent-[var(--accent)]" />Down & Dirty</label> : null}
          </>
        ) : null}
        <Button type="submit" size="sm" disabled={pending}>{pending ? "Filtering…" : "Apply filters"}</Button>
        <Link href={pathname} className="text-xs text-muted hover:text-text">Reset{activeCount ? ` (${activeCount})` : ""}</Link>
        <button type="button" className="text-xs text-accent hover:underline" onClick={() => setMore((m) => !m)}>{more ? "Fewer filters" : "More filters"}</button>
        <span className="ml-auto flex flex-wrap items-center gap-1.5">
          {presets.map((p) => (
            <span key={p.id} className="inline-flex items-center rounded-full border border-border text-xs">
              <Link href={`${pathname}?${p.query}`} className="pl-2.5 pr-1 py-0.5 hover:text-accent">{p.name}</Link>
              <button type="button" aria-label={`Delete preset ${p.name}`} className="pr-1.5 text-muted hover:text-red-500"
                onClick={() => start(async () => { await deletePresetAction(p.id); router.refresh(); })}><X size={12} /></button>
            </span>
          ))}
          {showSave ? (
            <span className="inline-flex items-center gap-1">
              <Input className="h-7 w-36 text-xs" placeholder="Preset name" value={presetName} onChange={(e) => setPresetName(e.target.value)} aria-label="Preset name" />
              <Button type="button" size="sm" variant="secondary" onClick={() => start(async () => {
                await savePresetAction(scope, presetName, sp.toString()); setShowSave(false); setPresetName(""); router.refresh();
              })}>Save</Button>
            </span>
          ) : (
            <button type="button" className="text-xs text-accent hover:underline" onClick={() => setShowSave(true)}>Save current filters</button>
          )}
        </span>
      </div>
    </form>
  );
}
