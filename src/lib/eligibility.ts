/**
 * Posting eligibility. All calculations use the owner's configured time zone
 * so "today" and weekdays match the owner's calendar.
 */

export type EligibilityInput = {
  lastPostedAt: Date | null;
  minDaysBetweenPosts: number | null;
  allowedPostingDays: number[];
};

/** Weekday (0=Sun) of a moment in a time zone. */
export function weekdayInZone(d: Date, timeZone: string): number {
  const name = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone }).format(d);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(name);
}

/** YYYY-MM-DD of a moment in a time zone. */
export function dateKeyInZone(d: Date, timeZone: string): string {
  const p = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone }).format(d);
  return p; // en-CA formats as YYYY-MM-DD
}

/** Offset in minutes of a zone at a given instant (e.g. -300 for EST). */
function zoneOffsetMinutes(at: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(at);
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second"));
  return Math.round((asUtc - at.getTime()) / 60000);
}

/** The instant at which the given local calendar day (YYYY-MM-DD) starts in the zone. */
export function startOfDayInZone(dateKey: string, timeZone: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d, 0, 0, 0));
  const off = zoneOffsetMinutes(guess, timeZone);
  let result = new Date(guess.getTime() - off * 60000);
  // DST correction pass
  const off2 = zoneOffsetMinutes(result, timeZone);
  if (off2 !== off) result = new Date(guess.getTime() - off2 * 60000);
  return result;
}

export function addDaysToKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

function weekdayOfKey(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * Next eligible posting date (start of that local day), or null when it was never posted
 * and no weekday restriction exists (= eligible now).
 * `defaultIntervalDays` applies only when the opportunity has no recorded minimum.
 */
export function computeNextEligible(
  o: EligibilityInput,
  timeZone: string,
  defaultIntervalDays: number,
  now: Date = new Date(),
): Date | null {
  let key: string;
  if (o.lastPostedAt) {
    const interval = o.minDaysBetweenPosts ?? defaultIntervalDays;
    key = addDaysToKey(dateKeyInZone(o.lastPostedAt, timeZone), Math.max(0, interval));
  } else {
    if (!o.allowedPostingDays.length) return null;
    key = dateKeyInZone(now, timeZone);
  }
  const allowed = o.allowedPostingDays.filter((d) => d >= 0 && d <= 6);
  if (allowed.length) {
    for (let i = 0; i < 7 && !allowed.includes(weekdayOfKey(key)); i++) key = addDaysToKey(key, 1);
  }
  return startOfDayInZone(key, timeZone);
}

/** Can the owner post to this opportunity today? */
export function isEligibleToday(
  o: EligibilityInput & { nextEligibleAt: Date | null },
  timeZone: string,
  now: Date = new Date(),
): boolean {
  const todayKey = dateKeyInZone(now, timeZone);
  if (o.allowedPostingDays.length && !o.allowedPostingDays.includes(weekdayInZone(now, timeZone))) return false;
  if (!o.nextEligibleAt) return true;
  return dateKeyInZone(o.nextEligibleAt, timeZone) <= todayKey;
}

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
