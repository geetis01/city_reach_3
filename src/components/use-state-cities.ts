"use client";
import { useEffect, useMemo, useState } from "react";

export type CityOption = { value: string; label: string; hint?: string; stateId: string };

const cache = new Map<string, Promise<CityOption[]>>();
function load(stateId: string) {
  if (!cache.has(stateId)) {
    cache.set(stateId, fetch(`/api/cities?state=${encodeURIComponent(stateId)}`)
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => { cache.delete(stateId); return []; }));
  }
  return cache.get(stateId)!;
}

/**
 * City options for the chosen state(s). The full list for a state is fetched on demand,
 * because loading every US city on every page would be far too large.
 * With no state chosen, returns `base` (the member's own cities).
 */
export function useStateCities(state: string | string[], base: CityOption[]): CityOption[] {
  const ids = useMemo(() => (Array.isArray(state) ? state : state ? [state] : []).filter(Boolean), [state]);
  const key = ids.join(",");
  const [loaded, setLoaded] = useState<Record<string, CityOption[]>>({});
  useEffect(() => {
    let live = true;
    for (const id of ids) {
      if (loaded[id]) continue;
      load(id).then((list) => { if (live) setLoaded((m) => ({ ...m, [id]: list })); });
    }
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return useMemo(() => {
    if (!ids.length) return base;
    const out = new Map<string, CityOption>();
    for (const c of base) if (ids.includes(c.stateId)) out.set(c.value, c);
    for (const id of ids) for (const c of loaded[id] ?? []) out.set(c.value, c);
    return [...out.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [ids, base, loaded]);
}
