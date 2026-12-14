import { Logo } from "@/components/logo";
import { APP_NAME } from "@/lib/site";

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <main className="dark min-h-dvh grid place-items-center bg-[#070b14] px-4 py-10 text-[#e6ebf4]">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3">
          <Logo />
          <div className="text-lg font-semibold tracking-tight">{APP_NAME}</div>
        </div>
        <div className="rounded-lg border border-[#233049] bg-[#111827] p-6 shadow-2xl">
          <h1 className="text-base font-semibold">{title}</h1>
          {subtitle ? <p className="mt-1 mb-4 text-xs text-[#8b97ab]">{subtitle}</p> : <div className="mb-4" />}
          {children}
        </div>
        {footer ? <div className="mt-4 text-center text-xs text-[#8b97ab] space-x-3">{footer}</div> : null}
      </div>
    </main>
  );
}

export const authInput = "w-full h-10 rounded-md border border-[#233049] bg-[#0a0f1a] px-3 text-sm focus:border-[#2f8bff] focus:outline-none";
export const authButton = "w-full h-10 rounded-md bg-[#2f8bff] text-sm font-medium text-white hover:bg-[#1f6bff] disabled:opacity-60";
export const authLabel = "block text-xs text-[#8b97ab] mb-1";
export const authLink = "text-[#2f8bff] hover:underline";
