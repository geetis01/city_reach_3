"use client";
import * as React from "react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { fieldClass } from "./input";

export type Option = { value: string; label: string; hint?: string };

/**
 * Searchable dropdown. Renders a hidden input named `name` so it works inside plain forms.
 */
export function Combobox({
  name, options, defaultValue = "", value: controlled, onChange, placeholder = "Search…", allowEmpty = true,
  emptyLabel = "— None —", className, id, required,
}: {
  name?: string; options: Option[]; defaultValue?: string; value?: string; onChange?: (v: string) => void;
  placeholder?: string; allowEmpty?: boolean; emptyLabel?: string; className?: string; id?: string; required?: boolean;
}) {
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const listId = useId();
  const selected = options.find((o) => o.value === value);
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const base = s ? options.filter((o) => o.label.toLowerCase().includes(s) || o.hint?.toLowerCase().includes(s)) : options;
    return (allowEmpty && !s ? [{ value: "", label: emptyLabel }, ...base] : base).slice(0, 200);
  }, [q, options, allowEmpty, emptyLabel]);

  useEffect(() => {
    const h = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const pick = (v: string) => {
    if (controlled === undefined) setInner(v);
    onChange?.(v);
    setOpen(false);
    setQ("");
  };

  return (
    <div ref={wrap} className={cn("relative", className)}>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        required={required && !value}
        className={cn(fieldClass, "h-9 pr-7")}
        placeholder={selected ? selected.label : placeholder}
        value={open ? q : selected?.label ?? ""}
        onFocus={() => { setOpen(true); setActive(0); }}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, filtered.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          else if (e.key === "Enter" && open) { e.preventDefault(); const o = filtered[active]; if (o) pick(o.value); }
          else if (e.key === "Escape") setOpen(false);
        }}
      />
      <span className="pointer-events-none absolute right-2.5 top-2.5 text-muted text-xs">▾</span>
      {open ? (
        <ul id={listId} role="listbox" className="absolute z-50 mt-1 max-h-64 w-full overflow-auto rounded-md border border-border bg-surface py-1 shadow-xl">
          {filtered.length === 0 ? <li className="px-3 py-2 text-sm text-muted">No matches</li> : null}
          {filtered.map((o, i) => (
            <li key={o.value || "__empty"} role="option" aria-selected={o.value === value}
              onMouseDown={(e) => { e.preventDefault(); pick(o.value); }}
              onMouseEnter={() => setActive(i)}
              className={cn("cursor-pointer px-3 py-1.5 text-sm flex justify-between gap-2", i === active && "bg-accent-soft", o.value === value && "font-medium text-accent")}>
              <span className="truncate">{o.label}</span>
              {o.hint ? <span className="text-xs text-muted shrink-0">{o.hint}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
