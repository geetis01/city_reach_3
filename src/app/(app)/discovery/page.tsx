import Link from "next/link";
import { countyLabel } from "@/lib/format";
import { ExternalLink, Search } from "lucide-react";
import { prisma } from "@/lib/db";
import { getRefData } from "@/lib/refdata";
import { getSettings } from "@/lib/settings";
import { facebookSearchUrl } from "@/lib/url";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/table";

export const metadata = { title: "Discovery" };

const TOPICS: { key: string; label: string; terms: string; category: string }[] = [
  { key: "buysell", label: "Buy and sell groups", terms: "buy sell trade", category: "Buy and sell" },
  { key: "community", label: "Community groups", terms: "community", category: "Community" },
  { key: "events", label: "Local events", terms: "events", category: "Local events" },
  { key: "networking", label: "Business networking", terms: "business networking", category: "Business networking" },
  { key: "classifieds", label: "Classified advertisements", terms: "classifieds", category: "Classified advertisements" },
  { key: "services", label: "Local services", terms: "local services", category: "Local services" },
  { key: "food", label: "Food and restaurants", terms: "food restaurants", category: "Food and restaurants" },
  { key: "pets", label: "Pets and animals", terms: "pets animals", category: "Pets and animals" },
];

export default async function DiscoveryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const s = await getSettings();
  const ref = await getRefData();
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined)) ?? "";
  const stateId = one("state") || s.defaultStateId || "";
  const cityId = one("city");
  const county = one("county").trim();
  const business = one("business").trim().slice(0, 100);
  const nicheId = one("niche");
  const niche = ref.niches.find((n) => n.id === nicheId);
  const topics = new Set((Array.isArray(sp.topic) ? sp.topic : sp.topic ? [sp.topic] : []) as string[]);
  const searched = "go" in sp;

  const state = ref.states.find((x) => x.id === stateId);
  const stateCities = stateId ? await prisma.city.findMany({ where: { stateId }, orderBy: { name: "asc" }, select: { id: true, name: true, stateId: true, county: { select: { name: true } } } }) : [];
  const city = stateCities.find((x) => x.id === cityId);
  const nationwide = Boolean(state?.name.startsWith("Nationwide"));
  // Nationwide / online: search by niche or topic only, with no place name.
  const place = nationwide ? "" : [city?.name ?? (county ? `${county} County` : ""), state?.abbreviation ?? state?.name ?? ""].filter(Boolean).join(" ");

  const searches: { label: string; query: string; category?: string; niche?: string }[] = [];
  const canSearch = searched && Boolean(place || niche || business || topics.size);
  if (canSearch) {
    if (niche) searches.push({ label: `Niche: ${niche.name}`, query: [place, niche.name.replace(/&/g, " ")].filter(Boolean).join(" ").replace(/\s+/g, " "), niche: niche.id });
    if (!topics.size && !business && !niche && place) searches.push({ label: "General", query: place });
    for (const t of TOPICS) if (topics.has(t.key)) searches.push({ label: t.label, query: [place, t.terms].filter(Boolean).join(" "), category: t.category });
    if (business) searches.push({ label: `Business category: ${business}`, query: [place, business].filter(Boolean).join(" ") });
  }
  const catId = (name?: string) => ref.categories.find((c) => c.name === name)?.id ?? "";

  // Records already saved for this place, to avoid re-adding them.
  const existing = searched && state ? await prisma.opportunity.count({ where: { stateId, ...(city ? { cityId: city.id } : {}), status: "ACTIVE" } }) : 0;

  return (
    <>
      <PageHeader title="Facebook Opportunity Discovery"
        description="Build Facebook searches for a place and topic, open them in Facebook while signed in to your own account, read each group's rules, then save only the groups and pages that qualify. City Reach does not scrape Facebook or bypass sign-in." />
      <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 xl:grid-cols-[380px_1fr]">
        <Card className="self-start">
          <CardHeader title="Search setup" />
          <form className="space-y-3 p-4" action="/discovery">
            <input type="hidden" name="go" value="1" />
            <Field label="State"><Select name="state" defaultValue={stateId}>{ref.states.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
            <Field label="City" hint="Cities for the chosen state. Leave empty to search by county or statewide.">
              <Select name="city" defaultValue={cityId}><option value="">— Any —</option>
                {stateCities.map((c) => <option key={c.id} value={c.id}>{c.name}{c.county ? ` (${countyLabel(c.county.name)})` : ""}</option>)}</Select>
            </Field>
            <Field label="County (optional)"><Input name="county" defaultValue={county} placeholder="e.g. Crawford" /></Field>
            <Field label="Niche (optional)" hint="Search for an interest or audience. With the state Nationwide / online, searches use the niche alone.">
              <Select name="niche" defaultValue={nicheId}><option value="">— None —</option>{ref.niches.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}</Select>
            </Field>
            <Field label="Business category (optional)"><Input name="business" defaultValue={business} placeholder="e.g. landscaping, restaurant" /></Field>
            <fieldset>
              <legend className="text-xs font-medium text-muted mb-1">Topics</legend>
              <div className="grid grid-cols-1 gap-1">
                {TOPICS.map((t) => (
                  <label key={t.key} className="flex items-center gap-2 text-sm"><input type="checkbox" name="topic" value={t.key} defaultChecked={topics.has(t.key)} className="accent-[var(--accent)]" />{t.label}</label>
                ))}
              </div>
            </fieldset>
            <Button type="submit"><Search size={14} /> Build searches</Button>
          </form>
        </Card>
        <Card>
          <CardHeader title="Facebook search links" description={canSearch ? `${place ? `For ${place}` : "Nationwide"}${niche ? ` · niche ${niche.name}` : ""}. ${existing} active records are already saved for this location.` : undefined}
            actions={searched && state ? <Link className="text-xs text-accent hover:underline" href={`/my-list?state=${stateId}${city ? `&city=${city.id}` : ""}${niche ? `&niche=${niche.id}` : ""}`}>View saved records</Link> : null} />
          {!searched ? <Empty>Choose a place, a niche or topics, then build searches.</Empty> : !canSearch ? <Empty>Choose a state (and ideally a city), or a niche.</Empty> : (
            <ul className="divide-y divide-border">
              {searches.map((x) => (
                <li key={x.label} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-48 flex-1">
                    <div className="text-sm font-medium">{x.label}</div>
                    <div className="text-xs text-muted font-mono">&ldquo;{x.query}&rdquo;</div>
                  </div>
                  <a className="inline-flex h-8 items-center gap-1 rounded-md bg-accent px-2.5 text-xs font-medium text-white hover:bg-accent-strong" href={facebookSearchUrl("groups", x.query)} target="_blank" rel="noopener noreferrer"><ExternalLink size={12} /> Search groups</a>
                  <a className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs hover:bg-surface-2" href={facebookSearchUrl("pages", x.query)} target="_blank" rel="noopener noreferrer"><ExternalLink size={12} /> Search pages</a>
                  <Link className="inline-flex h-8 items-center rounded-md border border-border px-2.5 text-xs hover:bg-surface-2"
                    href={`/opportunities/new?state=${stateId}${city ? `&city=${city.id}` : ""}${x.category ? `&category=${catId(x.category)}` : ""}${x.niche ? `&niche=${x.niche}` : ""}`}>Save a result…</Link>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-border p-4">
            <h3 className="text-sm font-semibold mb-2">Quick save from a result</h3>
            <form action="/opportunities/new" className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="state" value={stateId} />
              {city ? <input type="hidden" name="city" value={city.id} /> : null}
              {niche ? <input type="hidden" name="niche" value={niche.id} /> : null}
              <Field label="Facebook URL" className="flex-1 min-w-64"><Input name="url" placeholder="https://www.facebook.com/groups/…" required /></Field>
              <Field label="Name" className="min-w-48"><Input name="name" /></Field>
              <Field label="Type"><Select name="type"><option value="GROUP">Group</option><option value="PAGE">Page</option></Select></Field>
              <Button type="submit" variant="secondary">Continue</Button>
            </form>
            <p className="mt-2 text-xs text-muted">You will review approvals, membership and rules before saving. Duplicates are detected automatically.</p>
          </div>
        </Card>
      </div>
    </>
  );
}
