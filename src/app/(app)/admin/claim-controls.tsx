"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input } from "@/components/ui/input";
import { approveClaimAction, declineClaimAction, removeContributionsAction, setProThresholdAction, dismissReportsAction, removeReportedEntryAction } from "./claims-actions";

type Res = { ok: boolean; message?: string; error?: string };

function useRun() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<Res | null>(null);
  const router = useRouter();
  const run = (fn: () => Promise<Res>) => start(async () => { const r = await fn(); setMsg(r); router.refresh(); });
  const note = msg ? <p role="status" className={msg.ok ? "text-xs text-emerald-600 dark:text-emerald-400" : "text-xs text-red-500"}>{(msg.ok ? msg.message : msg.error) ?? ""}</p> : null;
  return { pending, run, note };
}

export function ClaimControls({ id, name, count }: { id: string; name: string; count: number }) {
  const [declining, setDeclining] = useState(false);
  const [result, setResult] = useState<Res | null>(null);
  const router = useRouter();
  const note = result ? <p role="status" className={result.ok ? "text-sm text-emerald-600 dark:text-emerald-400" : "text-sm text-red-500"}>{(result.ok ? result.message : result.error) ?? ""}</p> : null;
  return (
    <div className="space-y-3 p-4">
      <div className="flex flex-wrap gap-2">
        <ConfirmButton variant="primary" size="md" title={`Approve Pro for ${name}?`} confirmLabel="Approve and share"
          body={<p>Their {count} Down &amp; Dirty groups go onto the Master List, Pro turns on, and they get an email. Their future Down &amp; Dirty groups are shared automatically.</p>}
          onConfirm={() => approveClaimAction(id)} onDone={(r) => { if (r) setResult(r); router.refresh(); }}>
          Approve claim
        </ConfirmButton>
        <Button variant="secondary" onClick={() => setDeclining((d) => !d)}>Decline…</Button>
      </div>
      {declining ? (
        <ActionForm action={declineClaimAction.bind(null, id)} className="flex flex-wrap items-end gap-2">
          <Field label="Reason (emailed to the member)" className="min-w-72 flex-1"><Input name="note" required maxLength={500} placeholder="e.g. Several groups need approval to post. Please re-check them." /></Field>
          <Button type="submit" variant="secondary">Decline claim</Button>
        </ActionForm>
      ) : null}
      {note}
    </div>
  );
}

export function RemoveContributions({ id, count }: { id: string; count: number }) {
  const router = useRouter();
  return (
    <ConfirmButton size="sm" variant="secondary" title={`Remove all ${count} Master List entries this member added?`} confirmLabel="Remove them"
      body={<p>The entries leave the Master List for everyone. Members who already copied them keep their own copies. This can&apos;t be undone.</p>}
      onConfirm={() => removeContributionsAction(id)} onDone={() => router.refresh()}>
      Remove their {count} entries
    </ConfirmButton>
  );
}

export function ThresholdForm({ value }: { value: number }) {
  return (
    <ActionForm action={setProThresholdAction} className="flex flex-wrap items-end gap-2 p-4">
      <Field label="Down & Dirty groups needed to claim Pro"><Input name="threshold" type="number" min={1} max={10000} defaultValue={value} className="w-32" /></Field>
      <Button type="submit" variant="secondary">Save</Button>
    </ActionForm>
  );
}

export function ReportControls({ opportunityId }: { opportunityId: string }) {
  const { pending, run, note } = useRun();
  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => removeReportedEntryAction(opportunityId))}>Remove from Master List</Button>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => dismissReportsAction(opportunityId))}>Dismiss</Button>
      {note}
    </div>
  );
}
