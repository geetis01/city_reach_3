"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Textarea, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import type { ActionResult } from "@/lib/action";

export type AdValues = { name: string; headline: string; description: string; price: string; website: string; callToAction: string; brandId: string; category: string; imageId: string | null };

function preview(v: AdValues) {
  const price = v.price ? `$${Number(v.price.replace(/[$,]/g, "")).toFixed(2).replace(/\.00$/, "")}` : "";
  return [v.headline ? (price ? `${v.headline} — ${price}` : v.headline) : price, v.description, [v.callToAction, v.website].filter(Boolean).join(" ")]
    .filter((x) => x && x.trim()).join("\n\n");
}

export function AdForm({ initial, action, brands, isNew }: {
  initial: AdValues; action: (p: ActionResult | null, fd: FormData) => Promise<ActionResult>; brands: { id: string; name: string }[]; isNew: boolean;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const set = (k: keyof AdValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });
  const text = preview(v);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <ActionForm action={action} encType="multipart/form-data" className="grid gap-3 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2"
        successHref={isNew ? "/service-ads/{id}" : undefined} onResult={(r) => { if (r.ok && !isNew) router.refresh(); }}>
        <Field label="Advertisement name *" className="sm:col-span-2"><Input name="name" value={v.name} onChange={set("name")} required /></Field>
        <Field label="Headline" className="sm:col-span-2"><Input name="headline" value={v.headline} onChange={set("headline")} /></Field>
        <Field label="Description" className="sm:col-span-2"><Textarea name="description" rows={6} value={v.description} onChange={set("description")} placeholder="Describe only what the service actually includes." /></Field>
        <Field label="Price (USD)"><Input name="price" inputMode="decimal" value={v.price} onChange={set("price")} /></Field>
        <Field label="Category"><Input name="category" value={v.category} onChange={set("category")} /></Field>
        <Field label="Website"><Input name="website" type="url" value={v.website} onChange={set("website")} placeholder="https://" /></Field>
        <Field label="Call to action"><Input name="callToAction" value={v.callToAction} onChange={set("callToAction")} /></Field>
        <Field label="Brand"><Select name="brandId" value={v.brandId} onChange={set("brandId")}><option value="">— None —</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
        <Field group label="Image" hint="PNG, JPEG, GIF or WebP up to 4 MB.">
          <input type="file" name="image" accept="image/png,image/jpeg,image/gif,image/webp" className="text-sm" />
          {initial.imageId ? <label className="mt-1 flex items-center gap-1.5 text-xs"><input type="checkbox" name="removeImage" /> Remove current image</label> : null}
        </Field>
        <input type="hidden" name="imageId" value={initial.imageId ?? ""} />
        <div className="sm:col-span-2"><Button type="submit">{isNew ? "Create advertisement" : "Save advertisement"}</Button></div>
      </ActionForm>
      <div className="space-y-2">
        <div className="rounded-lg border border-border bg-surface">
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5"><h2 className="text-sm font-semibold">Post preview</h2><CopyButton text={text} label="Copy text" /></div>
          {initial.imageId ? <img src={`/api/media/${initial.imageId}`} alt="Ad image" className="w-full max-h-64 object-contain bg-black/20" /> : null}
          <p className="whitespace-pre-wrap p-4 text-sm">{text || <span className="text-muted">Fill in the fields to see the post text.</span>}</p>
        </div>
        <p className="text-xs text-muted">The post text uses only what you enter. No claims are added.</p>
      </div>
    </div>
  );
}
