import Link from "next/link";
import { peekEmailToken } from "@/lib/email";
import { AuthShell, authLink } from "@/components/auth-shell";
import { ResetForm } from "./reset-form";

export const metadata = { title: "Choose a new password" };
export const dynamic = "force-dynamic";

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = (await searchParams).token ?? "";
  const valid = await peekEmailToken(token, "RESET");
  return (
    <AuthShell title="Choose a new password" footer={<Link className={authLink} href="/login">Back to sign in</Link>}>
      {valid ? <ResetForm token={token} /> : (
        <p className="text-sm text-[#c6cfdd]">This link is invalid or has expired. <Link className={authLink} href="/forgot">Ask for a new one</Link>.</p>
      )}
    </AuthShell>
  );
}
