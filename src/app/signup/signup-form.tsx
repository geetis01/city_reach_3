"use client";
import Link from "next/link";
import { useActionState } from "react";
import { signupAction } from "./actions";
import { authButton, authInput, authLabel, authLink } from "@/components/auth-shell";

export function SignupForm() {
  const [state, action, pending] = useActionState(signupAction, null);
  if (state?.ok) return <p role="status" className="text-sm text-[#9cc7ff]">{state.message}</p>;
  return (
    <form action={action} className="space-y-3">
      <div>
        <label htmlFor="name" className={authLabel}>Your name</label>
        <input id="name" name="name" autoComplete="name" required maxLength={100} className={authInput} />
      </div>
      <div>
        <label htmlFor="username" className={authLabel}>Username</label>
        <input id="username" name="username" autoComplete="username" required maxLength={200} aria-describedby="username-hint" className={authInput} />
        <p id="username-hint" className="mt-1 text-xs text-[#8b97ab]">A short name to sign in with, like kelly or kelly.d (letters, numbers, dots, dashes). If you type your email, we&apos;ll use the part before the @.</p>
      </div>
      <div>
        <label htmlFor="email" className={authLabel}>Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className={authInput} />
      </div>
      <div>
        <label htmlFor="password" className={authLabel}>Password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={12} className={authInput} />
      </div>
      <div>
        <label htmlFor="confirm" className={authLabel}>Type the password again</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={12} className={authInput} />
      </div>
      <p className="text-xs text-[#8b97ab]">At least 12 characters, with an upper-case letter, a lower-case letter and a number.</p>
      <label className="flex items-start gap-2 text-xs text-[#c6cfdd]">
        <input type="checkbox" name="terms" required className="mt-0.5" />
        <span>I agree to the <Link className={authLink} href="/terms" target="_blank">Terms of Use</Link> and <Link className={authLink} href="/privacy" target="_blank">Privacy Policy</Link>.</span>
      </label>
      <label className="flex items-start gap-2 text-xs text-[#c6cfdd]">
        <input type="checkbox" name="consent" className="mt-0.5" />
        <span>Email me City Reach news and tips (optional).</span>
      </label>
      {state?.error ? <p role="alert" className="text-sm text-red-400">{state.error}</p> : null}
      <button disabled={pending} className={authButton}>{pending ? "Creating account…" : "Create free account"}</button>
    </form>
  );
}
