import { cn } from "@/lib/utils";
import type { Tone } from "@/lib/labels";

const tones: Record<Tone, string> = {
  green: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-emerald-500/30",
  red: "bg-red-500/15 text-red-700 dark:text-red-300 ring-red-500/30",
  yellow: "bg-amber-400/20 text-amber-800 dark:text-amber-200 ring-amber-500/30",
  gray: "bg-slate-500/15 text-slate-600 dark:text-slate-300 ring-slate-500/25",
  blue: "bg-accent-soft text-accent ring-accent/30",
  neutral: "bg-surface-2 text-muted ring-border",
};
const dots: Record<Tone, string> = {
  green: "bg-emerald-500", red: "bg-red-500", yellow: "bg-amber-400", gray: "bg-slate-400", blue: "bg-accent", neutral: "bg-muted",
};

export function Badge({ tone = "neutral", children, className, dot, title }: {
  tone?: Tone; children: React.ReactNode; className?: string; dot?: boolean; title?: string;
}) {
  return (
    <span title={title} className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset whitespace-nowrap", tones[tone], className)}>
      {dot ? <span className={cn("h-1.5 w-1.5 rounded-full", dots[tone])} aria-hidden /> : null}
      {children}
    </span>
  );
}
