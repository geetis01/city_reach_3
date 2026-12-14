"use client";
import { useStateCities } from "@/components/use-state-cities";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm";
import { Combobox } from "@/components/ui/combobox";
import { Field } from "@/components/ui/input";
import { signOutEverywhereAction, deleteCategoryAction } from "./actions";

export function SignOutEverywhere() {
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="space-y-1">
      <Button variant="secondary" size="sm" disabled={pending} onClick={() => start(async () => { const r = await signOutEverywhereAction(); setMsg(r.message ?? ""); })}>Sign out all other sessions</Button>
      {msg ? <p className="text-xs text-muted" role="status">{msg}</p> : null}
    </div>
  );
}

export function CategoryDelete({ id, disabled }: { id: string; disabled: boolean }) {
  const router = useRouter();
  return <ConfirmButton variant="ghost" disabled={disabled} title="Delete this category?" confirmLabel="Delete" onConfirm={() => deleteCategoryAction(id)} onDone={() => router.refresh()}>Delete</ConfirmButton>;
}

export function DefaultsFields({ countries, states, cities, initial }: {
  countries: { value: string; label: string }[]; states: { value: string; label: string; countryId: string }[];
  cities: { value: string; label: string; stateId: string }[]; initial: { country: string; state: string; city: string };
}) {
  const [country, setCountry] = useState(initial.country);
  const [state, setState] = useState(initial.state);
  const stateCities = useStateCities(state, cities);
  const [city, setCity] = useState(initial.city);
  return (
    <>
      <Field label="Default country"><Combobox name="defaultCountryId" options={countries} value={country} onChange={(v) => { setCountry(v); setState(""); setCity(""); }} /></Field>
      <Field label="Default state"><Combobox name="defaultStateId" options={states.filter((s) => !country || s.countryId === country)} value={state} onChange={(v) => { setState(v); setCity(""); }} /></Field>
      <Field label="Default city"><Combobox name="defaultCityId" options={stateCities} value={city} onChange={setCity} /></Field>
    </>
  );
}
