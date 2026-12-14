"use client";
import { useStateCities } from "@/components/use-state-cities";
import { useState } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { MultiSelect } from "@/components/multi-select";
import type { Option } from "@/components/ui/combobox";
import { createQueueAction } from "../actions";

export function QueueSetupForm({ posts, ads, campaigns, states, cities, niches, initial }: {
  posts: { id: string; title: string; isTemplate: boolean; isDraft: boolean }[]; ads: { id: string; name: string }[];
  campaigns: Option[]; states: Option[]; cities: (Option & { stateId: string })[]; niches: Option[];
  initial: { source: string; campaignId: string; campaignOnly: boolean; downDirty: boolean; favorites: boolean; eligibleToday: boolean };
}) {
  const [stateIds, setStateIds] = useState<string[]>([]);
  const cityOpts = useStateCities(stateIds, cities);
  const chk = (name: string, label: string, def = false, hint?: string) => (
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" name={name} defaultChecked={def} className="mt-0.5 accent-[var(--accent)]" /><span>{label}{hint ? <span className="block text-xs text-muted">{hint}</span> : null}</span></label>
  );
  return (
    <ActionForm action={createQueueAction} successHref="/posting-center/{id}" className="grid gap-4 xl:grid-cols-2">
      <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
        <h2 className="text-sm font-semibold">What to post</h2>
        <Field label="Saved post, template or advertisement *">
          <Select name="source" defaultValue={initial.source} required>
            <option value="">Choose…</option>
            <optgroup label="Templates">{posts.filter((p) => p.isTemplate).map((p) => <option key={p.id} value={`post:${p.id}`}>{p.title}{p.isDraft ? " (draft)" : ""}</option>)}</optgroup>
            <optgroup label="Posts">{posts.filter((p) => !p.isTemplate).map((p) => <option key={p.id} value={`post:${p.id}`}>{p.title}{p.isDraft ? " (draft)" : ""}</option>)}</optgroup>
            <optgroup label="Service advertisements">{ads.map((a) => <option key={a.id} value={`ad:${a.id}`}>{a.name}</option>)}</optgroup>
          </Select>
        </Field>
        <Field label="Campaign" hint="Supplies {{offer}}, {{price}}, {{website}} and other values, and links the history to the campaign.">
          <Select name="campaignId" defaultValue={initial.campaignId}><option value="">— None —</option>{campaigns.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Select>
        </Field>
        <Field label="Session name (optional)"><Input name="name" placeholder="e.g. Saturday Grayling push" /></Field>
        <div className="space-y-2 pt-1">
          <h3 className="text-xs font-medium text-muted">Only include</h3>
          {chk("campaignOnly", "Opportunities in the selected campaign", initial.campaignOnly)}
          {chk("downDirty", "Down & Dirty opportunities", initial.downDirty, "Joining and posting both confirmed as no approval")}
          {chk("favorites", "Favorites", initial.favorites)}
          {chk("promoApproved", "Approved for business promotions", false, "Rules confirmed to allow business promotion")}
          {chk("eligibleToday", "Eligible for posting today", initial.eligibleToday, "Respects allowed days and minimum days between posts")}
          {chk("joinedOnly", "Groups I have already joined")}
          <Field label="Type"><Select name="type" defaultValue=""><option value="">Groups and pages</option><option value="GROUP">Groups only</option><option value="PAGE">Pages only</option></Select></Field>
        </div>
      </section>
      <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
        <h2 className="text-sm font-semibold">Where</h2>
        <p className="text-xs text-muted">Choose states, cities, or both. When cities are chosen, only those cities are included. Leave both empty to include every location.</p>
        <Field group label="States"><MultiSelect name="stateIds" options={states} onChange={setStateIds} /></Field>
        <Field group label="Cities"><MultiSelect name="cityIds" options={cityOpts} /></Field>
        <Field group label="Niches" hint="Only groups tagged with any of these niches. Leave empty for all. Choose the state Nationwide / online for groups not tied to a town."><MultiSelect name="nicheIds" options={niches} height="h-36" /></Field>
      </section>
      <div className="xl:col-span-2 flex flex-wrap gap-2">
        <Button type="submit" name="intent" value="create">Build posting queue</Button>
        <Button type="submit" name="intent" value="count" variant="secondary">Count matches</Button>
      </div>
    </ActionForm>
  );
}
