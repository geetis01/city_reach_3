"use client";
import { useRouter } from "next/navigation";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action";

export type BrandValues = {
  name: string; website: string; description: string; contactEmail: string; phone: string;
  primaryColor: string; secondaryColor: string; defaultCta: string; logoId: string | null;
};

export function BrandForm({ initial, action, isNew }: {
  initial: BrandValues; action: (p: ActionResult | null, fd: FormData) => Promise<ActionResult>; isNew: boolean;
}) {
  const router = useRouter();
  return (
    <ActionForm action={action} className="grid gap-3 p-4 sm:grid-cols-2" successHref={isNew ? "/brands/{id}" : undefined}
      onResult={(r) => { if (r.ok && !isNew) router.refresh(); }} encType="multipart/form-data">
      <Field label="Brand name *"><Input name="name" defaultValue={initial.name} required /></Field>
      <Field label="Website"><Input name="website" type="url" defaultValue={initial.website} placeholder="https://" /></Field>
      <Field label="Contact email"><Input name="contactEmail" type="email" defaultValue={initial.contactEmail} /></Field>
      <Field label="Phone"><Input name="phone" defaultValue={initial.phone} /></Field>
      <Field label="Primary color"><div className="flex gap-2"><input type="color" aria-label="Pick primary color" defaultValue={initial.primaryColor || "#2f8bff"} onChange={(e) => { const t = e.currentTarget.nextElementSibling as HTMLInputElement; t.value = e.target.value; }} className="h-9 w-12 rounded border border-border bg-transparent" /><Input name="primaryColor" defaultValue={initial.primaryColor} placeholder="#2f8bff" /></div></Field>
      <Field label="Secondary color"><div className="flex gap-2"><input type="color" aria-label="Pick secondary color" defaultValue={initial.secondaryColor || "#0a0f1a"} onChange={(e) => { const t = e.currentTarget.nextElementSibling as HTMLInputElement; t.value = e.target.value; }} className="h-9 w-12 rounded border border-border bg-transparent" /><Input name="secondaryColor" defaultValue={initial.secondaryColor} placeholder="#0a0f1a" /></div></Field>
      <Field label="Default call to action" className="sm:col-span-2"><Input name="defaultCta" defaultValue={initial.defaultCta} /></Field>
      <Field label="Description" className="sm:col-span-2"><Textarea name="description" defaultValue={initial.description} /></Field>
      <Field label="Logo" hint="PNG, JPEG, GIF or WebP up to 4 MB." className="sm:col-span-2">
        <div className="flex items-center gap-3">
          {initial.logoId ? <img src={`/api/media/${initial.logoId}`} alt="Current logo" className="h-12 w-12 rounded object-contain border border-border bg-white" /> : null}
          <input type="file" name="logo" accept="image/png,image/jpeg,image/gif,image/webp" className="text-sm" />
        </div>
      </Field>
      <div className="sm:col-span-2"><Button type="submit">{isNew ? "Create brand" : "Save brand"}</Button></div>
    </ActionForm>
  );
}
