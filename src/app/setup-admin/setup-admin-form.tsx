"use client";
import { useActionState } from "react";
import { setupAdminAction } from "./actions";
import { authButton, authInput, authLabel } from "@/components/auth-shell";

export function SetupAdminForm() {
  const [state, action, pending] = useActionState(setupAdminAction, null);
  return (
    <form action={action} className="space-y-3">
      <div><label htmlFor="name" className={authLabel}>Your name</label><input id="name" name="name" autoComplete="name" required className={authInput} /></div>
      <div><label htmlFor="username" className={authLabel}>Username</label><input id="username" name="username" autoComplete="username" required placeholder="for example: kelly" className={authInput} /></div>
      <div><label htmlFor="password" className={authLabel}>Password</label><input id="password" name="password" type="password" autoComplete="new-password" required minLength={12} className={authInput} /></div>
      <div><label htmlFor="confirm" className={authLabel}>Type the password again</label><input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={12} className={authInput} /></div>
      <p className="text-xs text-[#8b97ab]">Password: at least 12 characters, and it must include a CAPITAL letter, a small letter and a number (for example: Grayling2026Reach).</p>
      {state?.error ? <p role="alert" className="rounded-md border border-red-500/50 bg-red-500/10 p-2 text-sm font-medium text-red-300">{state.error}</p> : null}
      <button disabled={pending} className={authButton}>{pending ? "Creating…" : "Create admin account and sign in"}</button>
    </form>
  );
}
