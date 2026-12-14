"use client";
import { useActionState } from "react";
import { resetAction } from "./actions";
import { authButton, authInput, authLabel } from "@/components/auth-shell";

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetAction, null);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="token" value={token} />
      <div>
        <label htmlFor="password" className={authLabel}>New password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={12} className={authInput} />
      </div>
      <div>
        <label htmlFor="confirm" className={authLabel}>Type it again</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={12} className={authInput} />
      </div>
      <p className="text-xs text-[#8b97ab]">At least 12 characters, with an upper-case letter, a lower-case letter and a number.</p>
      {state?.error ? <p role="alert" className="text-sm text-red-400">{state.error}</p> : null}
      <button disabled={pending} className={authButton}>{pending ? "Saving…" : "Save new password"}</button>
    </form>
  );
}
