"use client";
import Link from "next/link";
import { useActionState } from "react";
import { forgotAction } from "./actions";
import { AuthShell, authButton, authInput, authLabel, authLink } from "@/components/auth-shell";

export default function ForgotPage() {
  const [state, action, pending] = useActionState(forgotAction, null);
  return (
    <AuthShell title="Forgot your password?" subtitle="Enter the email address on your account."
      footer={<Link className={authLink} href="/login">Back to sign in</Link>}>
      {state?.ok ? <p role="status" className="text-sm text-[#9cc7ff]">{state.message}</p> : (
        <form action={action} className="space-y-3">
          <div>
            <label htmlFor="email" className={authLabel}>Email</label>
            <input id="email" name="email" type="email" autoComplete="email" required className={authInput} />
          </div>
          {state?.error ? <p role="alert" className="text-sm text-red-400">{state.error}</p> : null}
          <button disabled={pending} className={authButton}>{pending ? "Sending…" : "Email me a reset link"}</button>
        </form>
      )}
    </AuthShell>
  );
}
