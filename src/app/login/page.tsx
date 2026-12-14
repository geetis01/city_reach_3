import Link from "next/link";
import { redirect } from "next/navigation";
import { getOwner } from "@/lib/auth";
import { LoginForm } from "./login-form";
import { AuthShell, authLink } from "@/components/auth-shell";

export const metadata = { title: "Sign in" };

const NOTES: Record<string, string> = {
  verified: "Your email is confirmed. Sign in to get started.",
  reset: "Your password was changed. Sign in with the new one.",
  badlink: "That link is invalid or has expired. Sign in to get a new one, or reset your password.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (await getOwner()) redirect("/");
  const sp = await searchParams;
  const note = sp.note ? NOTES[sp.note] : undefined;
  return (
    <AuthShell title="Sign in" subtitle="Use your username or email address."
      footer={<><Link className={authLink} href="/signup">Create a free account</Link><Link className={authLink} href="/forgot">Forgot password?</Link></>}>
      {note ? <p role="status" className="mb-3 rounded-md bg-[#2f8bff]/10 p-2 text-xs text-[#9cc7ff]">{note}</p> : null}
      <LoginForm />
    </AuthShell>
  );
}
