"use client";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Upload, CheckCircle2 } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { parseCsv } from "@/lib/csv";
import { IMPORT_FIELDS, autoMap, type ImportFieldKey } from "@/lib/import-fields";
import { validateImportAction, commitImportAction } from "./actions";
import { cn } from "@/lib/utils";

type Result = { row: number; outcome: "new" | "duplicate-existing" | "duplicate-in-file" | "error" | "update"; name: string; url: string; errors: string[]; warnings: string[]; existingId?: string; changes?: string[] };
type Summary = { created: number; updated: number; skipped: number; errors: number; citiesCreated: number; countiesCreated: number; categoriesCreated: number; snapshotId: string };
const STEPS = ["Upload", "Map columns", "Preview", "Validate", "Confirm", "Summary"];
const OUTCOME: Record<Result["outcome"], { label: string; tone: "green" | "blue" | "yellow" | "red" | "gray" }> = {
  new: { label: "New", tone: "green" }, update: { label: "Update", tone: "blue" }, "duplicate-existing": { label: "Duplicate", tone: "gray" },
  "duplicate-in-file": { label: "Duplicate in file", tone: "yellow" }, error: { label: "Error", tone: "red" },
};

export function ImportWizard() {
  const [step, setStep] = useState(0);
  const [filename, setFilename] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [raw, setRaw] = useState<Record<string, string>[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [map, setMap] = useState<Record<string, ImportFieldKey | "">>({});
  const [updateExisting, setUpdateExisting] = useState(false);
  const [results, setResults] = useState<Result[] | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>("all");
  const [pending, start] = useTransition();

  const mapped = useMemo(() => raw.map((r) => {
    const o: Partial<Record<ImportFieldKey, string>> = {};
    for (const [h, k] of Object.entries(map)) if (k && r[h] !== undefined && r[h] !== "") o[k] = String(r[h]);
    return o;
  }), [raw, map]);
  const missingRequired = IMPORT_FIELDS.filter((f) => "required" in f && f.required && !Object.values(map).includes(f.key));
  const dupTargets = Object.values(map).filter(Boolean).filter((v, i, a) => a.indexOf(v) !== i);

  async function onFile(f: File) {
    setError(null); setResults(null); setSummary(null); setConfirmed(false);
    if (f.size > 3_500_000) { setError("File is larger than 3.5 MB. Split it into smaller files."); return; }
    const text = await f.text();
    setFilename(f.name);
    if (f.name.toLowerCase().endsWith(".json") || text.trim().startsWith("[") || text.trim().startsWith("{")) {
      try {
        const j = JSON.parse(text);
        if (j?.format === "city-reach-backup") { setError("This is a full backup file. Restore it from Data & Backups instead."); return; }
        const arr: Record<string, unknown>[] = Array.isArray(j) ? j : Array.isArray(j?.opportunities) ? j.opportunities : [];
        if (!arr.length) { setError("JSON must be an array of records (or {\"opportunities\": [...]})."); return; }
        const hs = [...new Set(arr.flatMap((o) => Object.keys(o)))];
        setHeaders(hs);
        setRaw(arr.map((o) => Object.fromEntries(hs.map((h) => [h, o[h] === null || o[h] === undefined ? "" : Array.isArray(o[h]) ? (o[h] as unknown[]).join(", ") : String(o[h])]))));
        setParseErrors([]);
        setMap(autoMap(hs));
      } catch { setError("The JSON file could not be read."); return; }
    } else {
      const p = parseCsv(text);
      if (!p.headers.length) { setError("No header row found."); return; }
      setHeaders(p.headers); setRaw(p.rows); setParseErrors(p.errors); setMap(autoMap(p.headers));
    }
    setStep(1);
  }

  const validate = () => start(async () => {
    setError(null);
    const r = await validateImportAction(mapped, updateExisting);
    if (!r.ok) { setError(r.error ?? "Validation failed"); return; }
    setResults(r.data as Result[]); setStep(3);
  });
  const commit = () => start(async () => {
    setError(null);
    const r = await commitImportAction(mapped, updateExisting, filename, confirmed);
    if (!r.ok) { setError(r.error ?? "Import failed"); return; }
    setSummary(r.data as Summary); setStep(5);
  });

  const counts = results?.reduce<Record<string, number>>((m, r) => ((m[r.outcome] = (m[r.outcome] ?? 0) + 1), m), {}) ?? {};
  const writes = (counts.new ?? 0) + (counts.update ?? 0);

  return (
    <Card>
      <CardHeader title="Import opportunities" description="CSV or JSON" />
      <ol className="flex flex-wrap gap-1 border-b border-border px-4 py-2 text-xs" aria-label="Import steps">
        {STEPS.map((s, i) => <li key={s} className={cn("rounded-full px-2.5 py-1", i === step ? "bg-accent text-white" : i < step ? "bg-accent-soft text-accent" : "text-muted")} aria-current={i === step ? "step" : undefined}>{i + 1}. {s}</li>)}
      </ol>
      <div className="p-4">
        {error ? <p role="alert" className="mb-3 rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-300">{error}</p> : null}

        {step === 0 ? (
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border p-10 text-center hover:border-accent">
            <Upload className="text-accent" />
            <span className="text-sm font-medium">Choose a CSV or JSON file</span>
            <span className="text-xs text-muted">Up to 5,000 rows. <Link href="/api/export?entity=template" className="text-accent underline">Download the template</Link>.</span>
            <input type="file" accept=".csv,.json,text/csv,application/json" className="sr-only" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} aria-label="Import file" />
          </label>
        ) : null}

        {step === 1 ? (
          <div className="space-y-3">
            <p className="text-sm"><strong>{filename}</strong> · {raw.length.toLocaleString()} rows · {headers.length} columns</p>
            {parseErrors.length ? <ul className="rounded-md bg-amber-400/10 p-2 text-xs text-amber-800 dark:text-amber-200">{parseErrors.map((e) => <li key={e}>{e}</li>)}</ul> : null}
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr className="text-left text-[11px] uppercase text-muted"><th className="py-1 pr-3">Column in file</th><th className="py-1 pr-3">Sample</th><th className="py-1">Maps to</th></tr></thead>
              <tbody>{headers.map((h) => (
                <tr key={h} className="border-t border-border">
                  <td className="py-1.5 pr-3 font-medium">{h}</td>
                  <td className="py-1.5 pr-3 text-xs text-muted max-w-56 truncate">{raw.find((r) => r[h])?.[h] ?? ""}</td>
                  <td className="py-1.5"><Select className="h-8" value={map[h] ?? ""} onChange={(e) => setMap({ ...map, [h]: e.target.value as ImportFieldKey })} aria-label={`Map ${h}`}>
                    <option value="">— Ignore —</option>{IMPORT_FIELDS.map((f) => <option key={f.key} value={f.key}>{f.label}{"required" in f && f.required ? " *" : ""}</option>)}
                  </Select></td>
                </tr>
              ))}</tbody>
            </table></div>
            {missingRequired.length ? <p className="text-sm text-red-500">Map required fields: {missingRequired.map((f) => f.label).join(", ")}.</p> : null}
            {dupTargets.length ? <p className="text-sm text-red-500">Each field can be mapped once ({[...new Set(dupTargets)].join(", ")}).</p> : null}
            <div className="flex gap-2"><Button variant="ghost" onClick={() => setStep(0)}>Back</Button><Button disabled={!!missingRequired.length || !!dupTargets.length} onClick={() => setStep(2)}>Preview</Button></div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-3">
            <p className="text-sm text-muted">First 10 rows as they will be read. Empty cells stay empty — nothing is filled in for you.</p>
            <div className="overflow-x-auto rounded border border-border"><table className="w-full text-xs">
              <thead><tr className="bg-surface-2 text-left">{IMPORT_FIELDS.filter((f) => Object.values(map).includes(f.key)).map((f) => <th key={f.key} className="px-2 py-1.5 whitespace-nowrap">{f.label}</th>)}</tr></thead>
              <tbody>{mapped.slice(0, 10).map((r, i) => <tr key={i} className="border-t border-border">{IMPORT_FIELDS.filter((f) => Object.values(map).includes(f.key)).map((f) => <td key={f.key} className="px-2 py-1 max-w-48 truncate">{r[f.key] ?? <span className="text-muted">—</span>}</td>)}</tr>)}</tbody>
            </table></div>
            <fieldset className="space-y-1 text-sm">
              <legend className="text-xs font-medium text-muted">When a Facebook URL is already in the master list</legend>
              <label className="flex items-center gap-2"><input type="radio" name="dup" checked={!updateExisting} onChange={() => setUpdateExisting(false)} className="accent-[var(--accent)]" /> Skip it (recommended)</label>
              <label className="flex items-center gap-2"><input type="radio" name="dup" checked={updateExisting} onChange={() => setUpdateExisting(true)} className="accent-[var(--accent)]" /> Update it with non-empty values from the file — every change is listed for review first</label>
            </fieldset>
            <div className="flex gap-2"><Button variant="ghost" onClick={() => setStep(1)}>Back</Button><Button disabled={pending} onClick={validate}>{pending ? "Validating…" : "Validate"}</Button></div>
          </div>
        ) : null}

        {step === 3 && results ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2 text-sm">
              {(["all", "new", "update", "duplicate-existing", "duplicate-in-file", "error"] as const).map((k) => (
                <button key={k} onClick={() => setFilter(k)} className={cn("rounded-full border px-2.5 py-0.5", filter === k ? "border-accent text-accent" : "border-border text-muted")}>
                  {k === "all" ? `All ${results.length}` : `${OUTCOME[k].label} ${counts[k] ?? 0}`}
                </button>
              ))}
            </div>
            <div className="max-h-[420px] overflow-auto rounded border border-border">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-surface-2"><tr className="text-left"><th className="px-2 py-1.5">Row</th><th className="px-2 py-1.5">Result</th><th className="px-2 py-1.5">Name</th><th className="px-2 py-1.5">Details</th></tr></thead>
                <tbody>{results.filter((r) => filter === "all" || r.outcome === filter).slice(0, 1000).map((r) => (
                  <tr key={r.row} className="border-t border-border align-top">
                    <td className="px-2 py-1 tabular">{r.row + 1}</td>
                    <td className="px-2 py-1"><Badge tone={OUTCOME[r.outcome].tone}>{OUTCOME[r.outcome].label}</Badge></td>
                    <td className="px-2 py-1">{r.name || <span className="text-muted">—</span>}<div className="text-muted break-all">{r.url}</div></td>
                    <td className="px-2 py-1">
                      {r.errors.map((e) => <div key={e} className="text-red-500">{e}</div>)}
                      {r.warnings.map((e) => <div key={e} className="text-muted">{e}</div>)}
                      {r.changes?.map((c) => <div key={c} className="text-accent">{c}</div>)}
                      {r.existingId ? <Link className="text-accent underline" href={`/opportunities/${r.existingId}`} target="_blank">existing record</Link> : null}
                    </td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <p className="text-xs text-muted">Row numbers match the line in your file (the header is line 1). Rows with errors are not imported; fix them in the file and import again.</p>
            <div className="flex gap-2"><Button variant="ghost" onClick={() => setStep(2)}>Back</Button><Button disabled={!writes} onClick={() => setStep(4)}>Continue</Button></div>
          </div>
        ) : null}

        {step === 4 && results ? (
          <div className="space-y-3">
            <ul className="text-sm space-y-1">
              <li><strong className="tabular">{counts.new ?? 0}</strong> new opportunities will be added</li>
              <li><strong className="tabular">{counts.update ?? 0}</strong> existing opportunities will be updated (changes listed in the previous step)</li>
              <li><strong className="tabular">{(counts["duplicate-existing"] ?? 0) + (counts["duplicate-in-file"] ?? 0)}</strong> duplicates will be skipped</li>
              <li><strong className="tabular">{counts.error ?? 0}</strong> rows with errors will be skipped</li>
              <li className="text-muted">Missing cities, counties and categories named in the file are created. A safety snapshot is saved first so you can roll back from Data & Backups.</li>
            </ul>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="accent-[var(--accent)]" /> I reviewed the validation results and want to import.</label>
            <div className="flex gap-2"><Button variant="ghost" onClick={() => setStep(3)}>Back</Button><Button disabled={!confirmed || pending} onClick={commit}>{pending ? "Importing…" : `Import ${writes} record${writes === 1 ? "" : "s"}`}</Button></div>
          </div>
        ) : null}

        {step === 5 && summary ? (
          <div className="space-y-3">
            <p className="flex items-center gap-2 text-base font-semibold text-emerald-600 dark:text-emerald-400"><CheckCircle2 /> Import complete</p>
            <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
              {([["Added", summary.created], ["Updated", summary.updated], ["Skipped duplicates", summary.skipped], ["Rows with errors", summary.errors], ["Cities created", summary.citiesCreated], ["Counties created", summary.countiesCreated], ["Categories created", summary.categoriesCreated]] as const).map(([l, n]) => (
                <div key={l} className="rounded border border-border p-2"><dt className="text-xs text-muted">{l}</dt><dd className="text-lg font-semibold tabular">{n}</dd></div>
              ))}
            </dl>
            <p className="text-xs text-muted">A safety snapshot was saved before the import (Data & Backups).</p>
            <div className="flex gap-2"><Link href="/my-list?sort=added&dir=desc" className="text-sm text-accent underline">View newest records</Link><Button variant="secondary" onClick={() => { setStep(0); setResults(null); setSummary(null); setRaw([]); setConfirmed(false); }}>Import another file</Button></div>
          </div>
        ) : null}
      </div>
    </Card>
  );
}
