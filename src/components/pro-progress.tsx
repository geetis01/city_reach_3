import Link from "next/link";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { proProgress } from "@/lib/earned-pro";

type Progress = Awaited<ReturnType<typeof proProgress>>;

/** Earned-Pro progress for Beginners: how many confirmed Down & Dirty groups they have, and what to do next. */
export function ProProgress({ p, className }: { p: Progress; className?: string }) {
  if (p.pro) return null;
  const status = p.pending
    ? "Your Pro claim is waiting for review. You'll get an email when it's approved."
    : p.eligible
      ? "You qualify! Claim your free Pro account."
      : `Confirm ${p.threshold - p.count} more group${p.threshold - p.count === 1 ? "" : "s"} where joining and posting need no approval.`;
  return (
    <Card className={cn("border-amber-500/40 p-4", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm"><strong>Earn free Pro:</strong> {p.count.toLocaleString("en-US")} of {p.threshold} Down &amp; Dirty groups</div>
        <Link href="/earn-pro" className={cn("inline-flex h-8 items-center rounded-md px-3 text-xs font-medium",
          p.eligible ? "bg-accent text-white hover:bg-accent-strong" : "border border-border hover:bg-surface-2")}>
          {p.eligible ? "Claim Pro" : p.pending ? "View claim" : "How it works"}
        </Link>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={p.threshold} aria-valuenow={Math.min(p.count, p.threshold)} aria-label="Pro progress">
        <div className={cn("h-full rounded-full", p.eligible || p.pending ? "bg-emerald-500" : "bg-accent")} style={{ width: `${p.percent}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted">{status}</p>
    </Card>
  );
}
