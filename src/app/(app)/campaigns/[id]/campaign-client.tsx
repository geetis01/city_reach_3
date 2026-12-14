"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, Select } from "@/components/ui/input";
import { ConfirmButton } from "@/components/ui/confirm";
import { Badge } from "@/components/ui/badge";
import { addMatchingOpportunitiesAction, removeCampaignOpportunityAction } from "../actions";

export function AddMatching({ campaignId }: { campaignId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [o, setO] = useState({ downDirtyOnly: false, favoritesOnly: false, joinedOnly: false, type: "" as "" | "GROUP" | "PAGE" });
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  if (!open) return <Button size="sm" onClick={() => setOpen(true)}>Add matching opportunities</Button>;
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <Select className="h-8 w-36" value={o.type} onChange={(e) => setO({ ...o, type: e.target.value as "" })} aria-label="Type"><option value="">Groups & pages</option><option value="GROUP">Groups</option><option value="PAGE">Pages</option></Select>
      <label className="flex items-center gap-1"><Checkbox checked={o.downDirtyOnly} onChange={(e) => setO({ ...o, downDirtyOnly: e.target.checked })} /> Down & Dirty only</label>
      <label className="flex items-center gap-1"><Checkbox checked={o.joinedOnly} onChange={(e) => setO({ ...o, joinedOnly: e.target.checked })} /> Joined only</label>
      <label className="flex items-center gap-1"><Checkbox checked={o.favoritesOnly} onChange={(e) => setO({ ...o, favoritesOnly: e.target.checked })} /> Favorites only</label>
      <Button size="sm" disabled={pending} onClick={() => start(async () => { const r = await addMatchingOpportunitiesAction(campaignId, o); setMsg((r.ok ? r.message : r.error) ?? ""); router.refresh(); })}>Add</Button>
      <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Close</Button>
      {msg ? <span className="w-full text-xs text-muted" role="status">{msg}</span> : null}
    </div>
  );
}

export function CampaignOppTable({ campaignId, rows }: { campaignId: string; rows: { id: string; name: string; place: string; type: string; archived: boolean; badges: React.ReactNode }[] }) {
  const router = useRouter();
  const [sel, setSel] = useState<Set<string>>(new Set());
  return (
    <div>
      {sel.size ? (
        <div className="flex items-center gap-2 border-b border-border bg-accent-soft px-3 py-2 text-sm">
          <strong>{sel.size} selected</strong>
          <ConfirmButton title={`Remove ${sel.size} from this campaign?`} body="The master records are not changed." confirmLabel="Remove"
            onConfirm={() => removeCampaignOpportunityAction(campaignId, [...sel])} onDone={() => { setSel(new Set()); router.refresh(); }}>Remove from campaign</ConfirmButton>
        </div>
      ) : null}
      <div className="overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="text-left text-[11px] uppercase text-muted">
          <th className="px-3 py-2 w-8"><Checkbox aria-label="Select all" checked={sel.size === rows.length} onChange={() => setSel(sel.size === rows.length ? new Set() : new Set(rows.map((r) => r.id)))} /></th>
          <th className="px-3 py-2">Name</th><th className="px-3 py-2">Location</th><th className="px-3 py-2">Status</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id} className="border-t border-border">
            <td className="px-3 py-2"><Checkbox aria-label={`Select ${r.name}`} checked={sel.has(r.id)} onChange={() => { const n = new Set(sel); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); setSel(n); }} /></td>
            <td className="px-3 py-2"><Link className="hover:text-accent font-medium" href={`/opportunities/${r.id}`}>{r.name}</Link> <span className="text-xs text-muted">{r.type === "GROUP" ? "Group" : "Page"}</span> {r.archived ? <Badge tone="gray">Archived</Badge> : null}</td>
            <td className="px-3 py-2 text-muted">{r.place}</td>
            <td className="px-3 py-2">{r.badges}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </div>
  );
}
