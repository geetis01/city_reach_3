import Link from "next/link";
import { Plus, PenSquare, Upload, Megaphone, Send } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { dashboardStats, postsByDay } from "@/lib/dashboard";
import { Card, CardHeader } from "@/components/ui/card";
import { Empty } from "@/components/ui/table";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { requireOwner } from "@/lib/auth";
import { proProgress } from "@/lib/earned-pro";
import { ProProgress } from "@/components/pro-progress";

export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

function Stat({ label, value, href, tone }: { label: string; value: number; href?: string; tone?: "green" | "red" | "yellow" | "blue" }) {
  const t = { green: "text-emerald-600 dark:text-emerald-400", red: "text-red-500", yellow: "text-amber-600 dark:text-amber-300", blue: "text-accent" }[tone ?? "blue"] ?? "";
  const inner = (
    <>
      <div className="text-[11px] font-medium uppercase tracking-wide text-muted">{label}</div>
      <div className={cn("mt-1 text-2xl font-semibold tabular", tone ? t : "")}>{value.toLocaleString("en-US")}</div>
    </>
  );
  return href ? <Link href={href} className="rounded-lg border border-border bg-surface px-3.5 py-3 hover:border-accent">{inner}</Link>
    : <div className="rounded-lg border border-border bg-surface px-3.5 py-3">{inner}</div>;
}

export default async function Dashboard() {
  const me = await requireOwner();
  const s = await getSettings();
  const progress = await proProgress(me);
  const [st, series, recent, openQueues] = await Promise.all([
    dashboardStats(s.timeZone),
    postsByDay(s.timeZone, 30),
    prisma.activityLog.findMany({ orderBy: { createdAt: "desc" }, take: 12 }),
    prisma.postingQueue.findMany({ where: { status: "OPEN" }, orderBy: { updatedAt: "desc" }, take: 5, include: { _count: { select: { items: { where: { status: "READY_TO_POST" } } } } } }),
  ]);
  const max = Math.max(1, ...series.map((d) => d.count));
  const quick = [
    { href: "/opportunities/new", label: "Add opportunity", icon: Plus },
    { href: "/post-builder/new", label: "Create post", icon: PenSquare },
    { href: "/import-export", label: "Import list", icon: Upload },
    { href: "/campaigns/new", label: "Start campaign", icon: Megaphone },
    { href: "/posting-center/new", label: "Posting session", icon: Send },
  ];
  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Marketing command center</h1>
          <p className="text-sm text-muted">{s.companyName} · {new Intl.DateTimeFormat("en-US", { dateStyle: "full", timeZone: s.timeZone }).format(new Date())}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {quick.map(({ href, label, icon: Icon }, i) => (
            <Link key={href} href={href} className={cn("inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium", i === 0 ? "bg-accent text-white hover:bg-accent-strong" : "border border-border bg-surface hover:bg-surface-2")}>
              <Icon size={15} /> {label}
            </Link>
          ))}
        </div>
      </div>

      <ProProgress p={progress} className="mb-4" />

      <section aria-label="Database" className="grid gap-2.5 grid-cols-2 sm:grid-cols-4 2xl:grid-cols-8 mb-2.5">
        <Stat label="Total states" value={st.states} href="/states?show=all" />
        <Stat label="States in use" value={st.statesUsed} href="/states" />
        <Stat label="Total cities" value={st.cities} href="/cities" />
        <Stat label="Facebook groups" value={st.groups} href="/groups" />
        <Stat label="Facebook pages" value={st.pages} href="/pages" />
        <Stat label="Total opportunities" value={st.total} href="/my-list" />
        <Stat label="Groups joined" value={st.joined} href="/my-list?membership=JOINED" tone="green" />
        <Stat label="Membership requests pending" value={st.pendingReq} href="/my-list?membership=REQUEST_PENDING" tone="yellow" />
      </section>
      <section aria-label="Posting" className="grid gap-2.5 grid-cols-2 sm:grid-cols-4 2xl:grid-cols-8 mb-5">
        <Stat label="Posting approval required" value={st.postApproval} href="/my-list?postApproval=APPROVAL_REQUIRED" tone="red" />
        <Stat label="No posting approval" value={st.noPostApproval} href="/my-list?postApproval=NO_APPROVAL" tone="green" />
        <Stat label="Down & Dirty" value={st.downDirty} href="/down-and-dirty" />
        <Stat label="Posts today" value={st.postedToday} href="/history?status=POSTED" tone="green" />
        <Stat label="Posts this week" value={st.postedWeek} href="/history?status=POSTED" />
        <Stat label="Posts this month" value={st.postedMonth} href="/history?status=POSTED" />
        <Stat label="Pending posts" value={st.pending} href="/posting-center" tone="yellow" />
        <Stat label="Active campaigns" value={st.activeCampaigns} href="/campaigns" />
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3 [&>*]:min-w-0">
        <Card className="xl:col-span-2">
          <CardHeader title="Confirmed posts, last 30 days" description={`${st.pendingApproval} awaiting group approval · ${st.queued} ready in open sessions · ${st.eligibleNow} opportunities eligible today`} />
          <div className="p-4">
            <div className="flex h-40 items-end gap-1" role="img" aria-label={`Posts per day for the last 30 days. Peak ${max}.`}>
              {series.map((d) => (
                <div key={d.day} className="group relative flex-1">
                  <div className="w-full rounded-t bg-accent/80 hover:bg-accent" style={{ height: `${(d.count / max) * 150}px`, minHeight: d.count ? 3 : 0 }} />
                  <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-surface-2 px-1.5 py-0.5 text-[10px] group-hover:block">{d.day.slice(5)}: {d.count}</span>
                </div>
              ))}
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-muted"><span>{series[0].day.slice(5)}</span><span>Today</span></div>
          </div>
        </Card>
        <Card>
          <CardHeader title="Open posting sessions" actions={<Link className="text-xs text-accent" href="/posting-center">All</Link>} />
          {openQueues.length ? (
            <ul className="divide-y divide-border">{openQueues.map((q) => (
              <li key={q.id}><Link className="flex justify-between px-4 py-2.5 text-sm hover:bg-surface-2" href={`/posting-center/${q.id}`}><span className="truncate">{q.name}</span><span className="text-xs text-muted">{q._count.items} ready</span></Link></li>
            ))}</ul>
          ) : <Empty>No open sessions.</Empty>}
        </Card>
        <Card className="xl:col-span-3">
          <CardHeader title="Recent activity" actions={<Link className="text-xs text-accent" href="/activity">Full log</Link>} />
          {recent.length ? (
            <ul className="divide-y divide-border">{recent.map((r) => (
              <li key={r.id} className="flex gap-3 px-4 py-2 text-sm"><time className="w-40 shrink-0 text-xs text-muted">{fmtDateTime(r.createdAt, s.timeZone)}</time><span className="min-w-0 truncate">{r.summary}</span></li>
            ))}</ul>
          ) : <Empty>No activity yet.</Empty>}
        </Card>
      </div>
    </>
  );
}
