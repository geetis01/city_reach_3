"use client";
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import type { Option } from "@/components/ui/combobox";

/** Checkbox list with search. Submits each selected value under `name`. */
export function MultiSelect({ name, options, defaultValues = [], height = "h-56", onChange }: {
  name: string; options: Option[]; defaultValues?: string[]; height?: string; onChange?: (v: string[]) => void;
}) {
  const [sel, setSel] = useState<Set<string>>(new Set(defaultValues));
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const s = q.toLowerCase();
    return s ? options.filter((o) => o.label.toLowerCase().includes(s) || o.hint?.toLowerCase().includes(s)) : options;
  }, [q, options]);
  const toggle = (v: string) => {
    const n = new Set(sel);
    if (n.has(v)) n.delete(v); else n.add(v);
    setSel(n);
    onChange?.([...n]);
  };
  return (
    <div className="rounded-md border border-border">
      {[...sel].map((v) => <input key={v} type="hidden" name={name} value={v} />)}
      <div className="flex items-center gap-2 border-b border-border p-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter…" className="h-8" aria-label="Filter options" />
        <span className="text-xs text-muted whitespace-nowrap">{sel.size} selected</span>
      </div>
      <ul className={`${height} overflow-auto p-1`}>
        {filtered.slice(0, 500).map((o) => (
          <li key={o.value}>
            <label className="flex items-center gap-2 rounded px-2 py-1 text-sm hover:bg-surface-2 cursor-pointer">
              <input type="checkbox" checked={sel.has(o.value)} onChange={() => toggle(o.value)} className="accent-[var(--accent)]" />
              <span className="truncate">{o.label}</span>{o.hint ? <span className="ml-auto text-xs text-muted">{o.hint}</span> : null}
            </label>
          </li>
        ))}
        {!filtered.length ? <li className="px-2 py-3 text-sm text-muted">Nothing matches.</li> : null}
      </ul>
    </div>
  );
}
