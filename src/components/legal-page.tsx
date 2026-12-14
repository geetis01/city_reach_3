import Link from "next/link";
import { APP_NAME } from "@/lib/site";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="dark min-h-dvh bg-[#070b14] px-4 py-10 text-[#e6ebf4]">
      <article className="mx-auto max-w-2xl space-y-4 text-sm leading-6 text-[#c6cfdd] [&_h2]:mt-6 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-[#e6ebf4] [&_ul]:list-disc [&_ul]:pl-5">
        <p><Link href="/login" className="text-[#2f8bff] hover:underline">← {APP_NAME}</Link></p>
        <h1 className="text-xl font-semibold text-[#e6ebf4]">{title}</h1>
        <p className="text-xs text-[#8b97ab]">Last updated {updated}</p>
        {children}
      </article>
    </main>
  );
}
