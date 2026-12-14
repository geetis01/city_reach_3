"use client";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { claimProAction } from "./actions";

export function ClaimForm({ count }: { count: number }) {
  return (
    <ActionForm action={claimProAction} className="space-y-3 p-4">
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="consent" required className="mt-1" />
        <span>I agree that my {count} Down &amp; Dirty groups, and the Down &amp; Dirty groups I add or update from now on, are shared on the Master List for all Pro members to use.</span>
      </label>
      <Button type="submit">Claim free Pro</Button>
    </ActionForm>
  );
}
