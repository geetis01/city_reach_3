export function fmtDate(d: Date | string | null | undefined, timeZone: string) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("en-US", { timeZone, month: "short", day: "numeric", year: "numeric" }).format(new Date(d));
}

export function fmtDateTime(d: Date | string | null | undefined, timeZone: string) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("en-US", {
    timeZone, month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
  }).format(new Date(d));
}

export function fmtNumber(n: number | null | undefined) {
  return n === null || n === undefined ? "—" : new Intl.NumberFormat("en-US").format(n);
}

export function fmtBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

/** yyyy-mm-dd for <input type="date"> from a stored Date (UTC date part). */
export function toDateInput(d: Date | null | undefined) {
  return d ? new Date(d).toISOString().slice(0, 10) : "";
}

/** "Crawford" → "Crawford County"; names that already carry their type (Parish, Borough, city…) are kept as is. */
export function countyLabel(name: string) {
  return /(County|Parish|Borough|Census Area|Municipality|city|City)$/.test(name) ? name : `${name} County`;
}
