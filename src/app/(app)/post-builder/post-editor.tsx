"use client";
import Link from "next/link";
import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, X, ImagePlus, ArrowUp, ArrowDown } from "lucide-react";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Select, Textarea, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { CopyButton } from "@/components/ui/copy-button";
import { ConfirmButton } from "@/components/ui/confirm";
import { Badge } from "@/components/ui/badge";
import type { ActionResult } from "@/lib/action";
import { VARIABLES, buildValues, findVariables, renderTemplate, composeText } from "@/lib/variables";
import { basicHashtags } from "@/lib/hashtags";
import { aiAssistAction, archivePostAction, duplicatePostAction } from "./actions";

export type CityCtx = { id: string; name: string; state: string; stateAbbr: string | null; county: string | null };
export type CampaignCtx = {
  id: string; name: string; brandId: string | null; targetAudience: string | null; cityIds: string[];
  businessName: string | null; website: string | null; offer: string | null; price: string | null;
  contactEmail: string | null; phone: string | null; callToAction: string | null;
};
export type BrandCtx = { id: string; name: string; website: string | null; contactEmail: string | null; phone: string | null; defaultCta: string | null };
export type PostValues = {
  id?: string; title: string; body: string; isTemplate: boolean; websiteUrl: string; callToAction: string; videoUrl: string;
  hashtags: string; brandId: string; campaignId: string; images: { id: string; filename: string }[]; status?: "ACTIVE" | "ARCHIVED";
};

const FB_LIMIT = 63206;
const AI_BUTTONS: [string, string][] = [
  ["write", "Write from notes"], ["rewrite", "Rewrite"], ["shorter", "Shorter"], ["longer", "Longer"], ["localize", "Localize"],
  ["grammar", "Fix spelling & grammar"], ["headline", "Headlines"], ["cta", "Calls to action"], ["variations", "Audience variations"], ["hashtags", "Hashtags"],
];

export function PostEditor({ initial, action, cities, campaigns, brands, defaultCityId, aiReady }: {
  initial: PostValues; action: (p: ActionResult | null, fd: FormData) => Promise<ActionResult>;
  cities: CityCtx[]; campaigns: CampaignCtx[]; brands: BrandCtx[]; defaultCityId: string | null; aiReady: boolean;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [images, setImages] = useState(initial.images);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [cityId, setCityId] = useState(defaultCityId ?? "");
  const [aiOut, setAiOut] = useState<string | null>(null);
  const [aiErr, setAiErr] = useState<string | null>(null);
  const [aiTask, setAiTask] = useState<string>("");
  const [showAll, setShowAll] = useState(false);
  const [pending, start] = useTransition();
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof PostValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });

  const campaign = campaigns.find((c) => c.id === v.campaignId) ?? null;
  const brand = brands.find((b) => b.id === (v.brandId || campaign?.brandId)) ?? null;
  const city = cities.find((c) => c.id === cityId) ?? null;
  const ctxFor = (c: CityCtx | null) => buildValues({
    city: c ? { name: c.name } : null, state: c ? { name: c.state } : null, county: c?.county ? { name: c.county } : null,
    campaign, brand, post: { websiteUrl: v.websiteUrl, callToAction: v.callToAction },
  });
  const full = composeText(v.body, v.callToAction, v.websiteUrl, v.hashtags);
  const rendered = renderTemplate(full, ctxFor(city));
  const vars = findVariables(full);
  const unknownVars = vars.filter((x) => !(VARIABLES as readonly string[]).includes(x));
  const localized = useMemo(() => {
    const ids = campaign?.cityIds.length ? campaign.cityIds : [];
    return ids.map((id) => cities.find((c) => c.id === id)).filter(Boolean).map((c) => ({ city: c!, ...renderTemplate(full, ctxFor(c!)) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full, campaign, brand, cities]);

  const insertVar = (name: string) => {
    const el = bodyRef.current;
    const token = `{{${name}}}`;
    if (!el) return setV({ ...v, body: v.body + token });
    const s = el.selectionStart, e = el.selectionEnd;
    const body = v.body.slice(0, s) + token + v.body.slice(e);
    setV({ ...v, body });
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + token.length, s + token.length); });
  };

  const runAi = (task: string) => start(async () => {
    setAiErr(null); setAiOut(null); setAiTask(task);
    const r = await aiAssistAction(task, v.body, { city: city?.name, state: city?.state, audience: campaign?.targetAudience ?? undefined, brand: brand?.name });
    if (r.ok) setAiOut(String(r.data ?? "")); else setAiErr(r.error ?? "AI request failed");
  });

  const suggestTags = () => {
    const tags = basicHashtags([city?.name, city?.state, brand?.name]);
    const existing = new Set(v.hashtags.split(/\s+/).filter(Boolean));
    setV({ ...v, hashtags: [...existing, ...tags.filter((t) => !existing.has(t))].join(" ") });
  };

  const moveImage = (i: number, d: number) => {
    const n = [...images];
    const j = i + d;
    if (j < 0 || j >= n.length) return;
    [n[i], n[j]] = [n[j], n[i]];
    setImages(n);
  };

  return (
    <ActionForm action={action} encType="multipart/form-data" successHref={initial.id ? undefined : "/post-builder/{id}"}
      onResult={(r) => { if (r.ok && initial.id) { setNewFiles([]); if (fileRef.current) fileRef.current.value = ""; router.refresh(); } }}
      className="grid grid-cols-1 gap-4 [&>*]:min-w-0 xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="space-y-4 min-w-0">
        <section className="rounded-lg border border-border bg-surface p-4 grid gap-3 sm:grid-cols-2">
          <Field label="Post title (internal) *" className="sm:col-span-2"><Input name="title" value={v.title} onChange={set("title")} required maxLength={200} /></Field>
          <Field label="Brand"><Select name="brandId" value={v.brandId} onChange={set("brandId")}><option value="">— None —</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
          <Field label="Campaign"><Select name="campaignId" value={v.campaignId} onChange={set("campaignId")}><option value="">— None —</option>{campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="isTemplate" checked={v.isTemplate} onChange={(e) => setV({ ...v, isTemplate: e.target.checked })} className="accent-[var(--accent)]" />
            Reusable template (can use {"{{variables}}"} that fill in per city and campaign)</label>
        </section>

        <section className="rounded-lg border border-border bg-surface">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-4 py-2">
            <span className="text-xs text-muted mr-1">Insert:</span>
            {VARIABLES.map((x) => <button type="button" key={x} onClick={() => insertVar(x)} className="rounded border border-border px-1.5 py-0.5 font-mono text-[11px] hover:border-accent hover:text-accent">{`{{${x}}}`}</button>)}
          </div>
          <div className="p-4">
            <Label htmlFor="p-body">Main post text</Label>
            <Textarea id="p-body" ref={bodyRef} name="body" rows={12} value={v.body} onChange={set("body")} className="font-[450] leading-relaxed" />
            <div className="mt-1 flex flex-wrap justify-between gap-2 text-xs text-muted">
              <span>{unknownVars.length ? <span className="text-red-500">Unknown variable{unknownVars.length > 1 ? "s" : ""}: {unknownVars.map((x) => `{{${x}}}`).join(", ")}</span> : vars.length ? `Variables: ${vars.map((x) => `{{${x}}}`).join(" ")}` : "No variables"}</span>
              <span className={full.length > FB_LIMIT ? "text-red-500" : ""}>{v.body.length.toLocaleString()} characters in text · {full.length.toLocaleString()} with CTA, link and hashtags</span>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-surface p-4 grid gap-3 sm:grid-cols-2">
          <Field label="Website URL"><Input name="websiteUrl" type="url" value={v.websiteUrl} onChange={set("websiteUrl")} placeholder="https://" /></Field>
          <Field label="Call to action"><Input name="callToAction" value={v.callToAction} onChange={set("callToAction")} placeholder={brand?.defaultCta ?? ""} /></Field>
          <Field label="Video link (reference)" hint="Paste a link to the video; upload the video itself on Facebook."><Input name="videoUrl" type="url" value={v.videoUrl} onChange={set("videoUrl")} placeholder="https://" /></Field>
          <Field label="Hashtags (optional)" hint={<button type="button" onClick={suggestTags} className="text-accent hover:underline">Suggest from city, state and brand</button>}>
            <Input name="hashtags" value={v.hashtags} onChange={set("hashtags")} placeholder="#Grayling #Michigan" />
          </Field>
          <div className="sm:col-span-2">
            <Label>Images</Label>
            {images.map((im) => <input key={im.id} type="hidden" name="imageIds" value={im.id} />)}
            <div className="flex flex-wrap gap-2">
              {images.map((im, i) => (
                <div key={im.id} className="relative w-28">
                  <img src={`/api/media/${im.id}`} alt={im.filename} className="h-28 w-28 rounded border border-border object-cover" />
                  <div className="absolute right-1 top-1 flex gap-0.5">
                    <button type="button" aria-label="Move earlier" onClick={() => moveImage(i, -1)} className="rounded bg-black/60 p-0.5 text-white"><ArrowUp size={12} /></button>
                    <button type="button" aria-label="Move later" onClick={() => moveImage(i, 1)} className="rounded bg-black/60 p-0.5 text-white"><ArrowDown size={12} /></button>
                    <button type="button" aria-label="Remove image" onClick={() => setImages(images.filter((x) => x.id !== im.id))} className="rounded bg-black/60 p-0.5 text-white"><X size={12} /></button>
                  </div>
                </div>
              ))}
              <label className="flex h-28 w-28 cursor-pointer flex-col items-center justify-center gap-1 rounded border border-dashed border-border text-xs text-muted hover:border-accent hover:text-accent">
                <ImagePlus size={18} /> Add images
                <input ref={fileRef} type="file" name="images" multiple accept="image/png,image/jpeg,image/gif,image/webp" className="sr-only"
                  onChange={(e) => setNewFiles([...(e.target.files ?? [])])} />
              </label>
            </div>
            {newFiles.length ? <p className="mt-1 text-xs text-muted">{newFiles.length} new image{newFiles.length > 1 ? "s" : ""} will upload when you save: {newFiles.map((f) => f.name).join(", ")}</p> : null}
          </div>
        </section>

        <section className="rounded-lg border border-border bg-surface">
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold"><Sparkles size={14} className="text-accent" /> AI writing assistant <span className="font-normal text-xs text-muted">(optional)</span></h2>
            {!aiReady ? <Link href="/settings#ai" className="text-xs text-accent">Set up in Settings</Link> : null}
          </div>
          <div className="p-4">
            <div className="flex flex-wrap gap-1.5">
              {AI_BUTTONS.map(([k, label]) => <Button key={k} type="button" size="sm" variant="secondary" disabled={pending || !aiReady} onClick={() => runAi(k)}>{label}</Button>)}
            </div>
            {!aiReady ? <p className="mt-2 text-xs text-muted">AI is not configured. Everything else works without it.</p> : null}
            {pending && aiTask ? <p className="mt-3 text-sm text-muted">Working…</p> : null}
            {aiErr ? <p role="alert" className="mt-3 text-sm text-red-500">{aiErr}</p> : null}
            {aiOut !== null ? (
              <div className="mt-3 rounded-md border border-accent/40 bg-accent-soft/40 p-3">
                <p className="whitespace-pre-wrap text-sm">{aiOut}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {["write", "rewrite", "shorter", "longer", "localize", "grammar"].includes(aiTask) ? <Button type="button" size="sm" onClick={() => { setV({ ...v, body: aiOut }); setAiOut(null); }}>Replace post text</Button> : null}
                  {aiTask === "hashtags" ? <Button type="button" size="sm" onClick={() => { setV({ ...v, hashtags: aiOut }); setAiOut(null); }}>Use as hashtags</Button> : null}
                  <CopyButton text={aiOut} />
                  <Button type="button" size="sm" variant="ghost" onClick={() => setAiOut(null)}>Dismiss</Button>
                </div>
                <p className="mt-2 text-[11px] text-muted">Review AI text before using it. Check that it adds no claims you cannot support.</p>
              </div>
            ) : null}
          </div>
        </section>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
        <section className="rounded-lg border border-border bg-surface">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
            <h2 className="text-sm font-semibold">Preview</h2>
            <CopyButton text={rendered.text} label="Copy post" />
          </div>
          <div className="px-4 pt-3">
            <Label>Preview for city</Label>
            <Combobox options={cities.map((c) => ({ value: c.id, label: c.name, hint: c.stateAbbr ?? c.state }))} value={cityId} onChange={setCityId} emptyLabel="No city (show variables)" />
          </div>
          <div className="m-4 rounded-lg border border-border bg-bg">
            <div className="flex items-center gap-2 p-3">
              <div className="h-9 w-9 rounded-full bg-accent/30" aria-hidden />
              <div><div className="text-sm font-semibold">{brand?.name ?? "Your post"}</div><div className="text-[11px] text-muted">Preview · not published</div></div>
            </div>
            <p className="whitespace-pre-wrap px-3 pb-3 text-sm">{rendered.text || <span className="text-muted">Start typing to preview.</span>}</p>
            {images.length ? (
              <div className={`grid gap-0.5 ${images.length > 1 ? "grid-cols-2" : ""}`}>
                {images.slice(0, 4).map((im) => <img key={im.id} src={`/api/media/${im.id}`} alt="" className="aspect-square w-full object-cover" />)}
              </div>
            ) : null}
            {v.videoUrl ? <p className="border-t border-border p-3 text-xs text-muted">Video: {v.videoUrl}</p> : null}
          </div>
          {rendered.missing.length ? (
            <p className="mx-4 mb-4 rounded-md bg-amber-400/15 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
              No value yet for {rendered.missing.map((m) => `{{${m}}}`).join(", ")}. Choose a city, campaign or brand that provides it — City Reach never makes up values.
            </p>
          ) : null}
        </section>

        {campaign ? (
          <section className="rounded-lg border border-border bg-surface">
            <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
              <h2 className="text-sm font-semibold">Localized versions · {campaign.name}</h2>
              <Badge tone="blue">{localized.length}</Badge>
            </div>
            {localized.length ? (
              <ul className="max-h-[480px] divide-y divide-border overflow-auto">
                {(showAll ? localized : localized.slice(0, 5)).map((l) => (
                  <li key={l.city.id} className="p-3">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{l.city.name}, {l.city.stateAbbr ?? l.city.state}</span>
                      <span className="flex items-center gap-1">{l.missing.length ? <Badge tone="yellow">Missing {l.missing.length}</Badge> : null}<CopyButton text={l.text} /></span>
                    </div>
                    <p className="whitespace-pre-wrap text-xs text-muted line-clamp-6">{l.text}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="p-4 text-xs text-muted">This campaign has no cities selected yet.</p>}
            {localized.length > 5 ? <button type="button" onClick={() => setShowAll(!showAll)} className="w-full border-t border-border py-2 text-xs text-accent">{showAll ? "Show fewer" : `Show all ${localized.length}`}</button> : null}
          </section>
        ) : null}

        <div className="rounded-lg border border-border bg-surface p-4 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button type="submit" name="intent" value="save">Save post</Button>
            <Button type="submit" name="intent" value="draft" variant="secondary">Save as draft</Button>
            {initial.id ? <Button type="button" variant="outline" disabled={pending} onClick={() => start(async () => { const r = await duplicatePostAction(initial.id!); if (r.id) router.push(`/post-builder/${r.id}`); })}>Duplicate</Button> : null}
          </div>
          {initial.id ? (
            <div className="flex flex-wrap gap-2 pt-1">
              <Link href={`/posting-center/new?post=${initial.id}`} className="text-xs text-accent hover:underline">Send to Posting Center →</Link>
              <span className="ml-auto">
                {initial.status === "ARCHIVED"
                  ? <Button type="button" size="sm" variant="ghost" onClick={() => start(async () => { await archivePostAction(initial.id!, false); router.refresh(); })}>Restore</Button>
                  : <ConfirmButton variant="ghost" title="Archive this post?" body="It is hidden from lists and pickers. History is kept." confirmLabel="Archive"
                      onConfirm={() => archivePostAction(initial.id!, true)} onDone={() => router.refresh()}>Archive</ConfirmButton>}
              </span>
            </div>
          ) : null}
        </div>
      </aside>
    </ActionForm>
  );
}
