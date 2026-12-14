"use client";
import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { ExternalLink, Star, ArrowUpDown } from "lucide-react";
import type { OppRow } from "./types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox, Select } from "@/components/ui/input";
import { Combobox, type Option } from "@/components/ui/combobox";
import { ConfirmButton } from "@/components/ui/confirm";
import { APPROVAL, MEMBERSHIP } from "@/lib/labels";
import { bulkAction, toggleFavoriteAction } from "@/app/(app)/master-list/actions";
import { cn } from "@/lib/utils";

type Bulk = { categories: Option[]; states: Option[]; cities: Option[]; campaigns: Option[]; niches: Option[]; isAdmin?: boolean };

function SortHeader({ field, label, className }: { field: string; label: string; className?: string }) {
  const sp = useSearchParams();
  const pathname = usePathname();
  const cur = sp.get("sort") ?? "name";
  const dir = sp.get("dir") ?? "asc";
  const next = new URLSearchParams(sp);
  next.set("sort", field);
  next.set("dir", cur === field && dir === "asc" ? "desc" : "asc");
  next.delete("page");
  return (
    <th className={cn("sticky top-0 z-10 bg-surface-2 text-left text-[11px] font-semibold uppercase tracking-wide text-muted px-3 py-2 border-b border-border whitespace-nowrap", className)}
      aria-sort={cur === field ? (dir === "asc" ? "ascending" : "descending") : "none"}>
      <Link href={`${pathname}?${next}`} className="inline-flex items-center gap-1 hover:text-text">
        {label}
        <ArrowUpDown size={11} className={cur === field ? "text-accent" : "opacity-40"} aria-hidden />
      </Link>
    </th>
  );
}

const plainTh = "sticky top-0 z-10 bg-surface-2 text-left text-[11px] font-semibold uppercase tracking-wide text-muted px-3 py-2 border-b border-border whitespace-nowrap";

export function OpportunityTable({ rows, bulk, timeZone, exportHref }: { rows: OppRow[]; bulk: Bulk; timeZone: string; exportHref: string }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [op, setOp] = useState("");
  const [value, setValue] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const allOn = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const ids = useMemo(() => [...selected], [selected]);
  const fmt = (d: string | null) => d ? new Intl.DateTimeFormat("en-US", { timeZone, month: "short", day: "numeric", year: "2-digit" }).format(new Date(d)) : "—";

  const run = (o: string, v?: string) => start(async () => {
    const r = await bulkAction({ ids, op: o as never, value: v });
    setMsg({ ok: r.ok, text: (r.ok ? r.message : r.error) ?? "" });
    if (r.ok) { setSelected(new Set()); setOp(""); setValue(""); router.refresh(); }
  });

  const valueOptions: Option[] | null =
    op === "category" ? bulk.categories : op === "state" ? bulk.states : op === "city" ? bulk.cities : op === "campaign" ? bulk.campaigns : op === "niche" ? bulk.niches
    : op === "joinApproval" || op === "postApproval" ? Object.entries(APPROVAL).map(([k, v]) => ({ value: k, label: v.label })) : null;

  return (
    <div>
      {selected.size > 0 ? (
        <div className="sticky top-14 z-20 flex flex-wrap items-center gap-2 border-b border-border bg-accent-soft px-3 py-2 text-sm" role="region" aria-label="Bulk actions">
          <strong>{selected.size} selected</strong>
          <Select value={op} onChange={(e) => { setOp(e.target.value); setValue(""); }} className="w-48 h-8" aria-label="Bulk action">
            <option value="">Choose action…</option>
            <option value="category">Assign category</option>
            <option value="state">Assign state</option>
            <option value="city">Assign city</option>
            <option value="campaign">Add to campaign</option>
            <option value="niche">Add a niche</option>
            <option value="favorite">Mark as favorite</option>
            <option value="unfavorite">Remove favorite</option>
            <option value="joinApproval">Update joining approval</option>
            <option value="postApproval">Update posting approval</option>
            {bulk.isAdmin ? <option value="publish">Publish to the shared Master List</option> : null}
          </Select>
          {valueOptions ? <Combobox options={valueOptions} value={value} onChange={setValue} className="w-56" allowEmpty={op === "category"} emptyLabel="No category" /> : null}
          {op ? <Button size="sm" disabled={pending || (!!valueOptions && !value && op !== "category")} onClick={() => run(op, value)}>Apply</Button> : null}
          <a className="text-xs underline text-accent" href={`/api/export?format=csv&ids=${ids.join(",")}`}>Export selected (CSV)</a>
          <span className="ml-auto flex gap-2">
            <ConfirmButton title={`Archive ${selected.size} records?`} body="Archived records are hidden from lists and queues. You can restore them at any time." confirmLabel="Archive"
              onConfirm={async () => { const r = await bulkAction({ ids, op: "archive" }); if (r.ok) { setSelected(new Set()); router.refresh(); } setMsg({ ok: r.ok, text: (r.ok ? r.message : r.error) ?? "" }); return r; }}>
              Archive
            </ConfirmButton>
            <ConfirmButton variant="secondary" title={`Restore ${selected.size} records?`} confirmLabel="Restore"
              onConfirm={async () => { const r = await bulkAction({ ids, op: "restore" }); if (r.ok) { setSelected(new Set()); router.refresh(); } setMsg({ ok: r.ok, text: (r.ok ? r.message : r.error) ?? "" }); return r; }}>
              Restore
            </ConfirmButton>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>
          </span>
        </div>
      ) : null}
      {msg ? <p role="status" className={cn("px-3 py-2 text-sm", msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-500")}>{msg.text}</p> : null}
      <div className="w-full overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr>
              <th className={cn(plainTh, "w-8")}>
                <Checkbox aria-label="Select all on this page" checked={allOn}
                  onChange={() => setSelected(allOn ? new Set() : new Set(rows.map((r) => r.id)))} />
              </th>
              <th className={cn(plainTh, "w-8")} aria-label="Favorite" />
              <SortHeader field="name" label="Group / Page" />
              <SortHeader field="city" label="City" />
              <SortHeader field="state" label="State" />
              <SortHeader field="members" label="Members" className="text-right" />
              <th className={plainTh}>Membership</th>
              <th className={plainTh}>Join</th>
              <th className={plainTh}>Post</th>
              <SortHeader field="lastPosted" label="Last posted" />
              <SortHeader field="nextEligible" label="Next eligible" />
              <th className={plainTh} aria-label="Open" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={cn("hover:bg-surface-2/60", selected.has(r.id) && "bg-accent-soft/50", r.status === "ARCHIVED" && "opacity-60")}>
                <td className="px-3 py-2 border-b border-border">
                  <Checkbox aria-label={`Select ${r.name}`} checked={selected.has(r.id)} onChange={() => {
                    const n = new Set(selected); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); setSelected(n);
                  }} />
                </td>
                <td className="px-1 py-2 border-b border-border">
                  <button aria-label={r.isFavorite ? "Remove from favorites" : "Add to favorites"} aria-pressed={r.isFavorite}
                    onClick={() => start(async () => { await toggleFavoriteAction(r.id); router.refresh(); })}
                    className={r.isFavorite ? "text-amber-400" : "text-muted/50 hover:text-amber-400"}>
                    <Star size={15} fill={r.isFavorite ? "currentColor" : "none"} />
                  </button>
                </td>
                <td className="px-3 py-2 border-b border-border min-w-56">
                  <Link href={`/opportunities/${r.id}`} className="font-medium hover:text-accent">{r.name}</Link>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                    <span>{r.type === "GROUP" ? "Group" : "Page"}</span>
                    {r.category ? <span>· {r.category}</span> : null}
                    {r.niches.map((n) => <Badge key={n} tone="blue">{n}</Badge>)}
                    {r.status === "ARCHIVED" ? <Badge tone="gray">Archived</Badge> : null}
                  </div>
                </td>
                <td className="px-3 py-2 border-b border-border whitespace-nowrap">{r.city ?? <span className="text-muted">—</span>}</td>
                <td className="px-3 py-2 border-b border-border whitespace-nowrap">{r.stateAbbr ?? r.state}</td>
                <td className="px-3 py-2 border-b border-border text-right tabular">{r.memberCount?.toLocaleString("en-US") ?? <span className="text-muted">—</span>}</td>
                <td className="px-3 py-2 border-b border-border"><Badge tone={MEMBERSHIP[r.membershipStatus as keyof typeof MEMBERSHIP].tone}>{MEMBERSHIP[r.membershipStatus as keyof typeof MEMBERSHIP].label}</Badge></td>
                <td className="px-3 py-2 border-b border-border"><Badge dot tone={APPROVAL[r.joinApproval as keyof typeof APPROVAL].tone}>{APPROVAL[r.joinApproval as keyof typeof APPROVAL].label}</Badge></td>
                <td className="px-3 py-2 border-b border-border"><Badge dot tone={APPROVAL[r.postApproval as keyof typeof APPROVAL].tone}>{APPROVAL[r.postApproval as keyof typeof APPROVAL].label}</Badge></td>
                <td className="px-3 py-2 border-b border-border whitespace-nowrap tabular text-muted">{fmt(r.lastPostedAt)}</td>
                <td className="px-3 py-2 border-b border-border whitespace-nowrap tabular">
                  {r.eligibleToday ? <Badge tone="green">Today</Badge> : <span className="text-muted">{fmt(r.nextEligibleAt)}</span>}
                </td>
                <td className="px-3 py-2 border-b border-border">
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-accent hover:underline" aria-label={`Open ${r.name} on Facebook`}>
                    <ExternalLink size={13} /> Open
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="px-3 py-2 text-right"><a className="text-xs text-accent hover:underline" href={exportHref}>Export these results (CSV)</a></div>
    </div>
  );
}
