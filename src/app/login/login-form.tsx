"use client";
import { useActionState } from "react";
import { loginAction } from "./actions";
import { authButton, authInput, authLabel } from "@/components/auth-shell";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null);
  return (
    <form action={action} className="space-y-3">
      <div>
        <label htmlFor="username" className={authLabel}>Username or email</label>
        <input id="username" name="username" autoComplete="username" required className={authInput} />
      </div>
      <div>
        <label htmlFor="password" className={authLabel}>Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={authInput} />
      </div>
      {state?.error ? <p role="alert" className="text-sm text-red-400">{state.error}</p> : null}
      {state?.message ? <p role="status" className="text-sm text-[#9cc7ff]">{state.message}</p> : null}
      <button disabled={pending} className={authButton}>{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
