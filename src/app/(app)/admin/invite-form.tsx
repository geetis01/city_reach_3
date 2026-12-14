"use client";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { inviteMemberAction } from "./actions";

export function InviteForm() {
  return (
    <ActionForm action={inviteMemberAction} resetOnSuccess className="grid gap-3 p-4 sm:grid-cols-[1fr_1fr_160px_auto] sm:items-end">
      <Field label="Name"><Input name="name" required maxLength={100} /></Field>
      <Field label="Email"><Input name="email" type="email" required /></Field>
      <Field label="Level"><Select name="level" defaultValue="BEGINNER"><option value="BEGINNER">Beginner</option><option value="PRO">Pro</option></Select></Field>
      <Button type="submit">Send invitation</Button>
    </ActionForm>
  );
}
