import Link from "next/link";
import { requireOwner, isPro } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SUPPORT_EMAIL } from "@/lib/site";

export const metadata = { title: "Welcome" };

export default async function WelcomePage() {
  const me = await requireOwner();
  const pro = isPro(me);
  const steps = [
    { title: "Add your business as a brand", body: "Brands hold your website, call to action and logo, so every post is ready to go.", href: "/brands/new" },
    { title: pro ? "Pick groups from the Master List" : "Preview the Master List", body: pro
      ? "Filter for groups that need no approval to join or post, then click “Add to my groups”."
      : "See the ready-made list of local groups. Pro unlocks the links, rules and one-click adding.", href: "/master-list?easy=1" },
    { title: "Find more groups yourself", body: "Discovery builds Facebook searches for any town, county or topic. Save what you find.", href: "/discovery" },
    { title: "Write a post once", body: "Use {{city}} and other variables so one post fits every town.", href: "/post-builder/new" },
    { title: "Run a posting session", body: "The Posting Center opens each group, copies your post, and tracks what you posted and when you can post again.", href: "/posting-center/new" },
    { title: "Read the Training Guide", body: "Step-by-step help for every screen, from the Master List to niche marketing. Find it any time in the menu.", href: "/training" },
  ];
  return (
    <>
      <PageHeader title={`Welcome to City Reach${me.name ? `, ${me.name}` : ""}!`} description="Your email is confirmed and your account is ready."
        actions={pro ? <Badge tone="green">Pro</Badge> : <Badge tone="gray">Beginner</Badge>} />
      <Card className="mb-4 p-4 text-sm">
        {pro ? <>You have <strong>Pro</strong> access, including the full Master List.</> : (
          <>You&apos;re on the free <strong>Beginner</strong> level. <strong>Pro</strong> (also free) unlocks the full Master List: Facebook links,
            posting rules and one-click &ldquo;Add to my groups&rdquo;. To upgrade, email <a className="text-accent underline" href={`mailto:${SUPPORT_EMAIL}?subject=City%20Reach%20Pro%20upgrade`}>{SUPPORT_EMAIL}</a>.</>
        )}
      </Card>
      <ol className="grid gap-3 md:grid-cols-2">
        {steps.map((s, i) => (
          <li key={s.href}>
            <Link href={s.href} className="block h-full rounded-lg border border-border bg-surface p-4 hover:border-accent">
              <div className="text-xs text-muted">Step {i + 1}</div>
              <div className="mt-1 font-semibold">{s.title}</div>
              <p className="mt-1 text-sm text-muted">{s.body}</p>
            </Link>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs text-muted">Always read a group&apos;s current rules on Facebook before posting. City Reach never posts to groups for you.</p>
    </>
  );
}
