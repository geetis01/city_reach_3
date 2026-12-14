"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Flag, Lock, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/input";
import { APPROVAL } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { addToMyListAction, removeFromMasterAction, reportMasterAction } from "./master-actions";

type Row = {
  id: string; name: string; type: "GROUP" | "PAGE"; memberCount: number | null; place: string; category: string | null; niches: string[];
  url: string | null; joinApproval: keyof typeof APPROVAL | null; postApproval: keyof typeof APPROVAL | null;
  groupRules: string | null; minDaysBetweenPosts: number | null;
};

const th = "sticky top-0 z-10 bg-surface-2 text-left text-[11px] font-semibold uppercase tracking-wide text-muted px-3 py-2 border-b border-border whitespace-nowrap";
const td = "px-3 py-2 border-b border-border align-middle";

function UpgradeDialog({ email, threshold, onClose }: { email: string; threshold: number; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="upgrade-title" onClick={onClose}>
      <div className="w-full max-w-sm rounded-lg border border-border bg-surface p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <h2 id="upgrade-title" className="flex items-center gap-2 text-base font-semibold"><Lock size={16} className="text-amber-400" aria-hidden /> Pro feature</h2>
          <button onClick={onClose} aria-label="Close" className="text-muted hover:text-text"><X size={16} /></button>
        </div>
        <p className="mt-3 text-sm">Pro members get each group&apos;s Facebook link, its posting rules, and one-click &ldquo;Add to my groups&rdquo;.</p>
        <p className="mt-2 text-sm"><strong>Pro is free for members who use City Reach.</strong> Confirm {threshold} groups in your Down &amp; Dirty list, share them on the Master List, and claim Pro.</p>
        <p className="mt-2 text-xs text-muted">Questions? Email <a className="text-accent underline" href={`mailto:${email}?subject=City%20Reach%20Pro`}>{email}</a>.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a className="inline-flex h-9 items-center rounded-md bg-accent px-3 text-sm font-medium text-white" href="/earn-pro">See my progress</a>
          <Button variant="ghost" onClick={onClose}>Close</Button>
        </div>
      </div>
    </div>
  );
}

const REASONS = [
  ["NEEDS_APPROVAL", "Now needs approval to join or post"],
  ["BROKEN_LINK", "Group deleted or link doesn't work"],
  ["NOT_RELEVANT", "Wrong place, niche or not a real group"],
  ["OTHER", "Something else"],
] as const;

function ReportForm({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<(typeof REASONS)[number][0]>("NEEDS_APPROVAL");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  if (msg?.ok) return <p role="status" className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">{msg.text}</p>;
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="mt-2 inline-flex items-center gap-1 text-xs text-muted hover:text-accent"><Flag size={12} aria-hidden /> Report a problem</button>;
  return (
    <div className="mt-2 flex flex-wrap items-end gap-2">
      <label className="text-xs">What&apos;s wrong?
        <select value={reason} onChange={(e) => setReason(e.target.value as typeof reason)} className="ml-1 h-8 rounded-md border border-border bg-surface px-2 text-xs">
          {REASONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Details (optional)" aria-label="Details"
        className="h-8 min-w-48 flex-1 rounded-md border border-border bg-surface px-2 text-xs" />
      <Button size="sm" disabled={pending} onClick={() => start(async () => { const r = await reportMasterAction({ id, reason, note }); setMsg({ ok: r.ok, text: (r.ok ? r.message : r.error) ?? "" }); })}>
        {pending ? "Sending…" : "Send report"}
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      {msg && !msg.ok ? <span role="alert" className="text-xs text-red-500">{msg.text}</span> : null}
    </div>
  );
}

export function MasterTable({ rows, pro, isAdmin, supportEmail, proThreshold = 100 }: { rows: Row[]; pro: boolean; isAdmin: boolean; supportEmail: string; proThreshold?: number }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [locked, setLocked] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const ids = [...selected];
  const allOn = rows.length > 0 && rows.every((r) => selected.has(r.id));

  const run = (fn: (ids: string[]) => Promise<{ ok: boolean; message?: string; error?: string }>, list = ids) => start(async () => {
    const r = await fn(list);
    setMsg({ ok: r.ok, text: (r.ok ? r.message : r.error) ?? "" });
    if (r.ok) { setSelected(new Set()); router.refresh(); }
  });

  const lockedCell = (label: string) => (
    <button type="button" onClick={() => setLocked(true)} className="inline-flex items-center gap-1 text-xs text-amber-500 hover:underline" aria-label={`${label}: Pro feature`}>
      <Lock size={12} aria-hidden /> Pro
    </button>
  );

  return (
    <div>
      {locked ? <UpgradeDialog email={supportEmail} threshold={proThreshold} onClose={() => setLocked(false)} /> : null}
      {pro && selected.size > 0 ? (
        <div className="sticky top-14 z-20 flex flex-wrap items-center gap-2 border-b border-border bg-accent-soft px-3 py-2 text-sm" role="region" aria-label="Selected entries">
          <strong>{selected.size} selected</strong>
          <Button size="sm" disabled={pending} onClick={() => run(addToMyListAction)}>Add to my groups</Button>
          {isAdmin ? <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(removeFromMasterAction)}>Remove from Master List</Button> : null}
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>
        </div>
      ) : null}
      {msg ? <p role="status" className={cn("px-3 py-2 text-sm", msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-500")}>{msg.text}</p> : null}
      <div className="w-full overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr>
              <th className={cn(th, "w-8")}>
                {pro ? <Checkbox aria-label="Select all on this page" checked={allOn} onChange={() => setSelected(allOn ? new Set() : new Set(rows.map((r) => r.id)))} /> : null}
              </th>
              <th className={th}>Name</th>
              <th className={th}>Place</th>
              <th className={th}>Category</th>
              <th className={th}>Members</th>
              <th className={th}>Join / post approval</th>
              <th className={th}>Facebook</th>
              <th className={th}><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <FragmentRow key={r.id} r={r} pro={pro} open={open === r.id} onToggle={() => setOpen(open === r.id ? null : r.id)}
                selected={selected.has(r.id)} onSelect={() => setSelected((s) => { const n = new Set(s); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); return n; })}
                lockedCell={lockedCell} onAdd={() => run(addToMyListAction, [r.id])} pending={pending} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  function FragmentRow({ r, pro, open, onToggle, selected, onSelect, lockedCell, onAdd, pending }: {
    r: Row; pro: boolean; open: boolean; onToggle: () => void; selected: boolean; onSelect: () => void;
    lockedCell: (label: string) => React.ReactNode; onAdd: () => void; pending: boolean;
  }) {
    return (
      <>
        <tr className="hover:bg-surface-2/60">
          <td className={td}>{pro ? <Checkbox aria-label={`Select ${r.name}`} checked={selected} onChange={onSelect} /> : <Lock size={12} className="text-muted" aria-hidden />}</td>
          <td className={td}>
            <button type="button" className="text-left font-medium hover:underline" onClick={pro ? onToggle : () => setLocked(true)}>{r.name}</button>
            <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-muted">{r.type === "GROUP" ? "Group" : "Page"}{r.niches.map((n) => <Badge key={n} tone="blue">{n}</Badge>)}</div>
          </td>
          <td className={cn(td, "whitespace-nowrap")}>{r.place}</td>
          <td className={td}>{r.category ?? "—"}</td>
          <td className={cn(td, "tabular-nums")}>{r.memberCount?.toLocaleString() ?? "—"}</td>
          <td className={td}>
            {pro && r.joinApproval && r.postApproval ? (
              <span className="flex flex-wrap gap-1">
                <Badge tone={APPROVAL[r.joinApproval].tone} title="Joining approval">Join: {APPROVAL[r.joinApproval].label}</Badge>
                <Badge tone={APPROVAL[r.postApproval].tone} title="Posting approval">Post: {APPROVAL[r.postApproval].label}</Badge>
              </span>
            ) : lockedCell("Approvals")}
          </td>
          <td className={td}>
            {pro && r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent hover:underline">Open <ExternalLink size={12} aria-hidden /></a> : lockedCell("Facebook link")}
          </td>
          <td className={cn(td, "text-right")}>
            {pro ? <Button size="sm" variant="secondary" disabled={pending} onClick={onAdd}>Add to my groups</Button>
              : <Button size="sm" variant="secondary" onClick={() => setLocked(true)}><Lock size={12} aria-hidden /> Unlock</Button>}
          </td>
        </tr>
        {pro && open ? (
          <tr>
            <td colSpan={8} className="border-b border-border bg-surface-2/40 px-6 py-3 text-sm">
              <div className="text-xs text-muted">Minimum days between posts: {r.minDaysBetweenPosts ?? "not recorded"}</div>
              <div className="mt-1 whitespace-pre-wrap">{r.groupRules ? r.groupRules : <span className="text-muted">No rules recorded. Read the group&apos;s rules on Facebook before posting.</span>}</div>
              <ReportForm id={r.id} />
            </td>
          </tr>
        ) : null}
      </>
    );
  }
}
