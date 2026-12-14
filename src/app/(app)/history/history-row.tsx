"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { POST_STATUS } from "@/lib/labels";
import { updateHistoryStatusAction, setHistoryUrlAction } from "../posting-center/actions";

type H = { id: string; when: string; opportunityId: string | null; opportunityName: string; place: string; brand: string | null; campaign: string | null; content: string; method: string; status: keyof typeof POST_STATUS; url: string | null; notes: string | null };

export function HistoryRow({ h }: { h: H }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState(h.url ?? "");
  const [err, setErr] = useState("");
  return (
    <tr className="border-t border-border align-top">
      <td className="px-3 py-2 text-xs whitespace-nowrap">{h.when}</td>
      <td className="px-3 py-2">{h.opportunityId ? <Link className="hover:text-accent font-medium" href={`/opportunities/${h.opportunityId}`}>{h.opportunityName}</Link> : h.opportunityName}<div className="text-xs text-muted">{h.place}</div></td>
      <td className="px-3 py-2 text-xs">{h.brand ?? "—"}<div className="text-muted">{h.campaign ?? ""}</div></td>
      <td className="px-3 py-2 max-w-sm">
        <button className="text-left text-xs text-muted hover:text-text" onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className={open ? "whitespace-pre-wrap" : "line-clamp-2"}>{h.content}</span>
        </button>
        {open && h.notes ? <p className="mt-1 whitespace-pre-wrap text-[11px] text-amber-700 dark:text-amber-300">{h.notes}</p> : null}
      </td>
      <td className="px-3 py-2 text-xs text-muted">{h.method}</td>
      <td className="px-3 py-2">
        <Badge tone={POST_STATUS[h.status].tone}>{POST_STATUS[h.status].label}</Badge>
        <select aria-label="Change status" disabled={pending} className="mt-1 block w-full rounded border border-border bg-surface text-[11px]" value=""
          onChange={(e) => { const v = e.target.value; if (!v) return; start(async () => { const r = await updateHistoryStatusAction(h.id, v); if (!r.ok) setErr(r.error ?? ""); router.refresh(); }); }}>
          <option value="">Change…</option>
          {Object.entries(POST_STATUS).filter(([k]) => k !== h.status).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        {err ? <p className="text-[11px] text-red-500">{err}</p> : null}
      </td>
      <td className="px-3 py-2 text-xs min-w-44">
        {h.url ? <a className="text-accent hover:underline break-all" href={h.url} target="_blank" rel="noopener noreferrer">Open post</a> : null}
        <form className="mt-1 flex gap-1" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await setHistoryUrlAction(h.id, url); setErr(r.ok ? "" : r.error ?? ""); router.refresh(); }); }}>
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Paste post URL" aria-label="Facebook post URL" className="w-full rounded border border-border bg-surface px-1 text-[11px]" />
          <button className="text-[11px] text-accent" disabled={pending}>Save</button>
        </form>
      </td>
    </tr>
  );
}
