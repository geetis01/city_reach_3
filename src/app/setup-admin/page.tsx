import Link from "next/link";
import { AuthShell, authLink } from "@/components/auth-shell";
import { adminSetupEmail, adminSetupOpen } from "./actions";
import { SetupAdminForm } from "./setup-admin-form";

export const metadata = { title: "Create the admin account" };
export const dynamic = "force-dynamic";

export default async function SetupAdminPage() {
  const open = await adminSetupOpen();
  const email = await adminSetupEmail();
  return (
    <AuthShell title={open ? "Create the admin account" : "Admin setup is closed"}
      subtitle={open ? <>One-time setup for <span className="text-[#e6ebf4]">{email}</span>. This page closes as soon as the admin account exists.</> : undefined}
      footer={<Link className={authLink} href="/login">Go to sign in</Link>}>
      {open ? <SetupAdminForm /> : <p className="text-sm text-[#c6cfdd]">An admin account already exists. Sign in instead.</p>}
    </AuthShell>
  );
}
