"use client";
import { useState } from "react";
import { Field, Input, Select } from "@/components/ui/input";
import { useStateCities } from "@/components/use-state-cities";

/**
 * State and city for Discovery. The city list follows the chosen state as soon as it changes.
 * A town that isn't in the list yet can be typed instead.
 */
export function PlaceFields({ states, stateId, cityId, town }: { states: { id: string; name: string }[]; stateId: string; cityId: string; town: string }) {
  const [state, setState] = useState(stateId);
  const [city, setCity] = useState(cityId);
  const cities = useStateCities(state, []);
  return (
    <>
      <Field label="State"><Select name="state" value={state} onChange={(e) => { setState(e.target.value); setCity(""); }}>{states.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
      <Field label="City" hint={cities.length ? "Cities for the chosen state. Leave empty to search by county or statewide." : "No towns are listed for this state yet. Type the town below."}>
        <Select name="city" value={city} onChange={(e) => setCity(e.target.value)} disabled={!cities.length}>
          <option value="">{cities.length ? "— Any —" : "— No towns listed yet —"}</option>
          {cities.map((c) => <option key={c.value} value={c.value}>{c.label}{c.hint ? ` (${c.hint})` : ""}</option>)}
        </Select>
      </Field>
      {!city ? <Field label="Or type a town (optional)"><Input name="town" defaultValue={town} maxLength={80} placeholder="e.g. Grayling" /></Field> : null}
    </>
  );
}
