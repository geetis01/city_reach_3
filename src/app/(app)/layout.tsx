import { cookies } from "next/headers";
import { requireOwner, isPro } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { Sidebar } from "@/components/sidebar";
import { Topbar } from "@/components/topbar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireOwner();
  const s = await getSettings();
  const theme = (await cookies()).get("cr_theme")?.value ?? s.theme;
  return (
    <div className="min-h-dvh">
      <Sidebar isAdmin={me.isAdmin} isPro={isPro(me)} />
      <div className="lg:pl-[var(--nav-w,15rem)] transition-[padding] duration-150">
        <Topbar owner={s.ownerName} theme={theme} />
        <main className="px-4 py-5 lg:px-6 max-w-none">{children}</main>
      </div>
    </div>
  );
}
