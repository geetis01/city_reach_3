import Link from "next/link";
import { redirect } from "next/navigation";
import { getOwner } from "@/lib/auth";
import { AuthShell, authLink } from "@/components/auth-shell";
import { SignupForm } from "./signup-form";

export const metadata = { title: "Create account" };

export default async function SignupPage() {
  if (await getOwner()) redirect("/");
  return (
    <AuthShell title="Create your free account" subtitle="We'll email you a link to confirm your address."
      footer={<>Already a member? <Link className={authLink} href="/login">Sign in</Link></>}>
      <SignupForm />
    </AuthShell>
  );
}
