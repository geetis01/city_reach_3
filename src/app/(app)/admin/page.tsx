import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { rawPrisma as prisma } from "@/lib/db";
import { masterCount } from "@/lib/master";
import { emailConfigured } from "@/lib/email";
import { getSettings } from "@/lib/settings";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/table";
import { MemberActions } from "./member-actions";
import { InviteForm } from "./invite-form";
import { TestEmailForm } from "./test-email-form";
import { ThresholdForm } from "./claim-controls";
import { getProThreshold } from "@/lib/earned-pro";

export const metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

const PAGE = 100;

export default async function AdminPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const s = await getSettings();
  const q = sp.q?.trim();
  const show = sp.show ?? "all";
  const page = Math.max(1, Number(sp.page) || 1);
  const where = {
    AND: [
      q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { email: { contains: q, mode: "insensitive" as const } }, { username: { contains: q, mode: "insensitive" as const } }] } : {},
      show === "requests" ? { upgradeRequestedAt: { not: null }, level: "BEGINNER" as const, isAdmin: false } : {},
      show === "pro" ? { level: "PRO" as const } : {},
      show === "beginner" ? { level: "BEGINNER" as const, isAdmin: false } : {},
      show === "unverified" ? { emailVerifiedAt: null } : {},
      show === "disabled" ? { disabledAt: { not: null } } : {},
    ],
  };
  const [members, total, verified, pro, requests, consent, master, reports, threshold] = await Promise.all([
    prisma.user.findMany({ where, orderBy: [{ upgradeRequestedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }], skip: (page - 1) * PAGE, take: PAGE }),
    prisma.user.count({ where }),
    prisma.user.count({ where: { emailVerifiedAt: { not: null } } }),
    prisma.user.count({ where: { level: "PRO" } }),
    prisma.user.count({ where: { upgradeRequestedAt: { not: null }, level: "BEGINNER", isAdmin: false } }),
    prisma.user.count({ where: { emailVerifiedAt: { not: null }, emailConsent: true } }),
    masterCount(),
    prisma.masterReport.groupBy({ by: ["opportunityId"], where: { resolvedAt: null } }).then((r) => r.length),
    getProThreshold(),
  ]);
  const fmt = (d: Date | null) => d ? new Intl.DateTimeFormat("en-US", { timeZone: s.timeZone, month: "short", day: "numeric", year: "numeric" }).format(d) : "—";
  const stat = (label: string, value: number, href?: string) => (
    <Card className="p-4"><div className="text-xs text-muted">{label}</div><div className="mt-1 text-2xl font-semibold tabular-nums">{href ? <Link href={href} className="hover:underline">{value}</Link> : value}</div></Card>
  );
  return (
    <>
      <PageHeader title="Admin" description="Members, Pro upgrades, the shared Master List and the member email list."
        actions={<><a className="inline-flex h-9 items-center rounded-md border border-border px-3 text-sm hover:bg-surface-2" href="/api/admin/members">Download verified emails (CSV)</a>
          <a className="inline-flex h-9 items-center rounded-md border border-border px-3 text-sm hover:bg-surface-2" href="/api/admin/members?consent=1">Only those who opted in</a></>} />
      {!emailConfigured() ? (
        <Card className="mb-4 border-amber-500/40 p-4 text-sm"><strong>Email is not set up yet.</strong> Sign-up stays closed until the SMTP settings are added in Vercel (see the setup guide).</Card>
      ) : null}
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {stat("Verified members", verified)}
        {stat("Pro members", pro, "/admin?show=pro")}
        {stat("Pro claims waiting", requests, "/admin?show=requests")}
        {stat("Opted in to emails", consent)}
        {stat("Master List entries", master, "/master-list")}
        {stat("Entries with open reports", reports, "/admin/reports")}
      </div>
      <Card className="mb-4">
        <CardHeader title="Earned Pro" description="Beginners claim free Pro once their Down & Dirty list reaches this many groups and they agree to share them on the Master List. You review each claim." />
        <ThresholdForm value={threshold} />
      </Card>
      <Card className="mb-4">
        <CardHeader title="Test email" description={`Check that City Reach can send email. Sends from ${process.env.EMAIL_FROM ?? process.env.SMTP_USER ?? "the SMTP mailbox"} through ${process.env.SMTP_HOST ?? "(no SMTP server set)"}.`} />
        <TestEmailForm defaultTo={me.email ?? ""} />
      </Card>
      <Card className="mb-4">
        <CardHeader title="Invite a member" description="They get an email with a link to choose their own password. You never see or set it." />
        <InviteForm />
      </Card>
      <form className="mb-3 flex flex-wrap items-end gap-2" role="search">
        <Input name="q" defaultValue={q ?? ""} placeholder="Search name, email or username" className="w-64" aria-label="Search members" />
        <Select name="show" defaultValue={show} className="w-48" aria-label="Show">
          <option value="all">All members</option><option value="requests">Pro claims</option><option value="pro">Pro</option>
          <option value="beginner">Beginner</option><option value="unverified">Email not confirmed</option><option value="disabled">Disabled</option>
        </Select>
        <Button type="submit" size="sm">Show</Button>
      </form>
      <Card>
        <CardHeader title={`Members (${total})`} />
        {members.length ? (
          <div className="w-full overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead><tr className="text-left text-[11px] uppercase tracking-wide text-muted">
                <th className="px-3 py-2 border-b border-border">Member</th><th className="px-3 py-2 border-b border-border">Level</th>
                <th className="px-3 py-2 border-b border-border">Email</th><th className="px-3 py-2 border-b border-border">Signed up</th>
                <th className="px-3 py-2 border-b border-border">Last sign-in</th><th className="px-3 py-2 border-b border-border"><span className="sr-only">Actions</span></th>
              </tr></thead>
              <tbody>{members.map((u) => (
                <tr key={u.id} className="hover:bg-surface-2/60 align-top">
                  <td className="px-3 py-2 border-b border-border"><Link href={`/admin/members/${u.id}`} className="font-medium hover:text-accent hover:underline">{u.name ?? u.username}</Link><div className="text-xs text-muted">@{u.username}</div></td>
                  <td className="px-3 py-2 border-b border-border space-x-1">
                    {u.isAdmin ? <Badge tone="blue">Admin</Badge> : u.level === "PRO" ? <Badge tone="green">Pro</Badge> : <Badge tone="gray">Beginner</Badge>}
                    {u.upgradeRequestedAt && u.level === "BEGINNER" && !u.isAdmin ? <Link href={`/admin/members/${u.id}`}><Badge tone="yellow">Claim: review</Badge></Link> : null}
                    {u.proEarnedAt && u.level === "PRO" ? <Badge tone="green">Earned</Badge> : null}
                    {u.disabledAt ? <Badge tone="red">Disabled</Badge> : null}
                  </td>
                  <td className="px-3 py-2 border-b border-border"><div className="break-all">{u.email ?? "—"}</div>
                    <div className="text-xs text-muted">{u.emailVerifiedAt ? "Confirmed" : "Not confirmed"}{u.emailConsent ? " · opted in" : ""}</div></td>
                  <td className="px-3 py-2 border-b border-border whitespace-nowrap">{fmt(u.createdAt)}</td>
                  <td className="px-3 py-2 border-b border-border whitespace-nowrap">{fmt(u.lastLoginAt)}</td>
                  <td className="px-3 py-2 border-b border-border">
                    {u.isAdmin ? null : <MemberActions id={u.id} name={u.name ?? u.username} level={u.level} disabled={Boolean(u.disabledAt)} verified={Boolean(u.emailVerifiedAt)} self={u.id === me.id} />}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <Empty>No members match.</Empty>}
      </Card>
      {total > PAGE ? (
        <div className="mt-3 flex justify-end gap-3 text-xs">
          {page > 1 ? <Link className="text-accent underline" href={`/admin?${new URLSearchParams({ ...(q ? { q } : {}), show, page: String(page - 1) })}`}>Previous</Link> : null}
          {page * PAGE < total ? <Link className="text-accent underline" href={`/admin?${new URLSearchParams({ ...(q ? { q } : {}), show, page: String(page + 1) })}`}>Next</Link> : null}
        </div>
      ) : null}
    </>
  );
}
