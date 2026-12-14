"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, Database, Map, Building2, Users, Flag, Zap, Star, PenSquare, Send, Megaphone, Tag,
  History, ScrollText, ArrowLeftRight, HardDrive, Settings, ChevronsLeft, ChevronsRight, Compass, Palette, Menu, X, ListChecks, ShieldCheck, Lock, Sparkles, BookOpen, Award,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";

export const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/training", label: "Training Guide", icon: BookOpen },
  { href: "/earn-pro", label: "Earn Pro", icon: Award, beginner: true },
  { href: "/master-list", label: "Master List", icon: Database, pro: true },
  { href: "/my-list", label: "My Groups & Pages", icon: ListChecks },
  { href: "/states", label: "States", icon: Map },
  { href: "/cities", label: "Cities", icon: Building2 },
  { href: "/niches", label: "Niches", icon: Sparkles },
  { href: "/groups", label: "Facebook Groups", icon: Users },
  { href: "/pages", label: "Facebook Pages", icon: Flag },
  { href: "/discovery", label: "Discovery", icon: Compass },
  { href: "/down-and-dirty", label: "Down & Dirty", icon: Zap },
  { href: "/niche-down-and-dirty", label: "Niche Down & Dirty", icon: Zap, pro: true },
  { href: "/favorites", label: "Favorites", icon: Star },
  { href: "/post-builder", label: "Post Builder", icon: PenSquare },
  { href: "/posting-center", label: "Posting Center", icon: Send },
  { href: "/campaigns", label: "Campaign Manager", icon: Megaphone },
  { href: "/service-ads", label: "Service Ads", icon: Tag },
  { href: "/brands", label: "Brands", icon: Palette },
  { href: "/history", label: "Posting History", icon: History },
  { href: "/activity", label: "Activity Log", icon: ScrollText },
  { href: "/import-export", label: "Import/Export", icon: ArrowLeftRight },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/admin", label: "Admin", icon: ShieldCheck, admin: true },
  { href: "/backups", label: "Data & Backups", icon: HardDrive, admin: true },
] as { href: string; label: string; icon: typeof Settings; pro?: boolean; admin?: boolean; beginner?: boolean }[];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

export function Sidebar({ isAdmin, isPro }: { isAdmin: boolean; isPro: boolean }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => {
    try { setCollapsed(localStorage.getItem("cr_nav") === "1"); } catch { /* storage unavailable */ }
  }, []);
  useEffect(() => setMobileOpen(false), [pathname]);
  const toggle = () => {
    setCollapsed((c) => {
      try { localStorage.setItem("cr_nav", c ? "0" : "1"); } catch { /* ignore */ }
      return !c;
    });
  };

  const nav = (
    <nav aria-label="Main" className="flex-1 overflow-y-auto py-2">
      {NAV.filter((n) => (!n.admin || isAdmin) && (!n.beginner || !isPro)).map(({ href, label, icon: Icon, pro }) => {
        const active = isActive(pathname, href);
        return (
          <Link key={href} href={href} title={collapsed ? label : undefined} aria-current={active ? "page" : undefined}
            className={cn("mx-2 my-0.5 flex items-center gap-3 rounded-md px-2.5 py-1.5 text-[13px] transition-colors",
              active ? "bg-[#2f8bff]/15 text-white" : "text-sidebar-text hover:bg-white/5 hover:text-white")}>
            <Icon size={16} className={cn("shrink-0", active && "text-[#2f8bff]")} aria-hidden />
            <span className={cn("truncate", collapsed && "lg:hidden")}>{label}</span>
            {pro && !isPro ? <Lock size={12} className={cn("ml-auto shrink-0 text-amber-400", collapsed && "lg:hidden")} aria-label="Pro feature" /> : null}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <>
      <button className="lg:hidden fixed left-3 top-3 z-50 rounded-md bg-sidebar p-2 text-white" aria-label="Open navigation" onClick={() => setMobileOpen(true)}>
        <Menu size={18} />
      </button>
      {mobileOpen ? <div className="lg:hidden fixed inset-0 z-40 bg-black/60" onClick={() => setMobileOpen(false)} aria-hidden /> : null}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 flex flex-col bg-sidebar border-r border-white/5 transition-[width,transform] duration-150",
        "w-60 -translate-x-full lg:translate-x-0", mobileOpen && "translate-x-0",
        collapsed ? "lg:w-14" : "lg:w-60",
      )}>
        <div className="flex h-14 items-center gap-2.5 px-3 border-b border-white/5">
          <Logo size={28} />
          <div className={cn("min-w-0", collapsed && "lg:hidden")}>
            <div className="text-sm font-semibold text-white leading-tight">City Reach</div>
            <div className="text-[10px] text-sidebar-text truncate">{isAdmin ? "Admin" : isPro ? "Pro member" : "Beginner member"}</div>
          </div>
          <button className="lg:hidden ml-auto text-sidebar-text" aria-label="Close navigation" onClick={() => setMobileOpen(false)}><X size={18} /></button>
        </div>
        {nav}
        <button onClick={toggle} className="hidden lg:flex items-center gap-2 border-t border-white/5 px-4 py-3 text-xs text-sidebar-text hover:text-white"
          aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}>
          {collapsed ? <ChevronsRight size={16} /> : <><ChevronsLeft size={16} /> Collapse</>}
        </button>
      </aside>
      <style>{`@media (min-width:1024px){:root{--nav-w:${collapsed ? "3.5rem" : "15rem"}}}`}</style>
    </>
  );
}
