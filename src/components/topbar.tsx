import { Search, LogOut } from "lucide-react";
import { logoutAction } from "@/app/login/actions";
import { ThemeToggle } from "./theme-toggle";

export function Topbar({ owner, theme }: { owner: string; theme: string }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-surface/90 backdrop-blur px-4 pl-14 lg:pl-4">
      <form action="/my-list" className="relative flex-1 max-w-xl" role="search">
        <Search size={15} className="absolute left-2.5 top-2.5 text-muted" aria-hidden />
        <input name="q" placeholder="Search groups, pages, URLs, cities, notes…" aria-label="Search my groups and pages"
          className="h-9 w-full rounded-md border border-border bg-bg pl-8 pr-3 text-sm focus:border-accent focus:outline-none" />
      </form>
      <div className="ml-auto flex items-center gap-1">
        <ThemeToggle current={theme} />
        <span className="hidden sm:block px-2 text-xs text-muted">{owner}</span>
        <form action={logoutAction}>
          <button className="flex h-8 items-center gap-1.5 rounded-md px-2 text-xs text-muted hover:bg-surface-2 hover:text-text" aria-label="Sign out">
            <LogOut size={15} /> <span className="hidden sm:inline">Sign out</span>
          </button>
        </form>
      </div>
    </header>
  );
}
