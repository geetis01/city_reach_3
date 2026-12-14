"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmButton } from "@/components/ui/confirm";
import { createBackupAction, restoreAction, verifyStoredAction, deleteBackupAction } from "./actions";

export function CreateBackup() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button disabled={pending} onClick={() => start(async () => {
      const r = await createBackupAction();
      if (r.ok && r.id) { window.location.href = `/api/backups/${r.id}`; router.refresh(); }
    })}>{pending ? "Creating…" : "Create & download backup"}</Button>
  );
}

export function BackupRowActions({ id, label }: { id: string; label: string }) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="inline-flex flex-wrap justify-end gap-1.5">
      <a href={`/api/backups/${id}`} className="inline-flex h-8 items-center rounded-md border border-border px-2.5 text-xs hover:bg-surface-2">Download</a>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => start(async () => { const r = await verifyStoredAction(id); setMsg({ ok: r.ok, text: (r.ok ? r.message : r.error) ?? "" }); })}>Verify</Button>
      <Button size="sm" variant="secondary" onClick={() => { setTyped(""); setMsg(null); ref.current?.showModal(); }}>Restore</Button>
      <ConfirmButton variant="ghost" title="Delete this backup?" body="Download it first if you may need it." confirmLabel="Delete" onConfirm={() => deleteBackupAction(id)} onDone={() => router.refresh()}>Delete</ConfirmButton>
      {msg ? <span role="status" className={`w-full text-right text-xs ${msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>{msg.text}</span> : null}
      <dialog ref={ref} className="m-auto w-[min(92vw,480px)] rounded-lg border border-border bg-surface p-0 text-left text-text shadow-2xl">
        <div className="space-y-3 p-5">
          <h3 className="text-base font-semibold">Restore backup from {label}?</h3>
          <p className="text-sm text-muted">All current City Reach data is replaced with this backup. The backup&apos;s integrity is checked first, and a safety snapshot of the current data is saved before anything changes, so you can undo this.</p>
          <label className="block text-sm">Type <strong>RESTORE</strong> to confirm<Input value={typed} onChange={(e) => setTyped(e.target.value)} className="mt-1" autoComplete="off" /></label>
          {msg && !msg.ok ? <p role="alert" className="text-sm text-red-500">{msg.text}</p> : null}
          {msg?.ok ? <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">{msg.text}</p> : null}
        </div>
        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
          <Button variant="ghost" onClick={() => ref.current?.close()}>Close</Button>
          <Button variant="danger" disabled={pending || typed.trim().toUpperCase() !== "RESTORE"} onClick={() => start(async () => {
            const r = await restoreAction(id, typed);
            setMsg({ ok: r.ok, text: (r.ok ? r.message : r.error) ?? "" });
            if (r.ok) router.refresh();
          })}>{pending ? "Restoring…" : "Restore"}</Button>
        </div>
      </dialog>
    </span>
  );
}
