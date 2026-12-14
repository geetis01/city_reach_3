import Link from "next/link";
import { peekEmailToken } from "@/lib/email";
import { AuthShell, authLink } from "@/components/auth-shell";
import { ResetForm } from "./reset-form";

export const metadata = { title: "Choose a new password" };
export const dynamic = "force-dynamic";

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string; invite?: string }> }) {
  const sp = await searchParams;
  const token = sp.token ?? "";
  const invite = sp.invite === "1";
  const valid = await peekEmailToken(token, "RESET");
  return (
    <AuthShell title={invite ? "Welcome! Choose your password" : "Choose a new password"} subtitle={invite ? "Set a password to activate your City Reach account." : undefined} footer={<Link className={authLink} href="/login">Back to sign in</Link>}>
      {valid ? <ResetForm token={token} /> : (
        <p className="text-sm text-[#c6cfdd]">This link is invalid or has expired. <Link className={authLink} href="/forgot">Ask for a new one</Link>.</p>
      )}
    </AuthShell>
  );
}
