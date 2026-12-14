"use client";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { sendTestEmailAction } from "./actions";

export function TestEmailForm({ defaultTo }: { defaultTo: string }) {
  return (
    <ActionForm action={sendTestEmailAction} className="flex flex-wrap items-end gap-3 p-4">
      <Field label="Send to" className="min-w-64 flex-1"><Input name="to" type="email" defaultValue={defaultTo} required /></Field>
      <Button type="submit" variant="secondary">Send test email</Button>
    </ActionForm>
  );
}
