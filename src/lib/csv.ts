import Papa from "papaparse";

/** Cells starting with these characters can run as formulas in spreadsheet apps. */
const FORMULA = /^[=+\-@\t\r]/;

export function safeCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = v instanceof Date ? v.toISOString() : Array.isArray(v) ? v.join(", ") : String(v);
  return FORMULA.test(s) ? "'" + s : s;
}

/** Reverse of safeCell for values coming back in through import. */
export function unsafeCell(s: string): string {
  return s.length > 1 && s[0] === "'" && FORMULA.test(s[1]) ? s.slice(1) : s;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  return "﻿" + Papa.unparse({ fields: headers, data: rows.map((r) => r.map(safeCell)) }, { newline: "\r\n" });
}

export function parseCsv(text: string): { headers: string[]; rows: Record<string, string>[]; errors: string[] } {
  const r = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ""), { header: true, skipEmptyLines: "greedy", transformHeader: (h) => h.trim() });
  return {
    headers: r.meta.fields ?? [],
    rows: r.data.map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, unsafeCell(String(v ?? "").trim())]))),
    errors: r.errors.slice(0, 20).map((e) => `Row ${(e.row ?? 0) + 2}: ${e.message}`),
  };
}
