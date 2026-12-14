import { prisma } from "@/lib/db";
import { getRefData } from "@/lib/refdata";
import { PageHeader } from "@/components/ui/page-header";
import { QueueSetupForm } from "./setup-form";

export const metadata = { title: "New posting session" };

export default async function NewQueuePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const ref = await getRefData();
  const [posts, ads] = await Promise.all([
    prisma.post.findMany({ where: { status: "ACTIVE" }, orderBy: [{ isTemplate: "desc" }, { title: "asc" }], select: { id: true, title: true, isTemplate: true, isDraft: true } }),
    prisma.serviceAd.findMany({ where: { status: "ACTIVE" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const source = sp.post ? `post:${sp.post}` : sp.ad ? `ad:${sp.ad}` : "";
  return (
    <>
      <PageHeader title="New posting session" description="Choose what to post and where. City Reach builds a queue with a localized version for every opportunity." />
      <QueueSetupForm
        posts={posts} ads={ads}
        campaigns={ref.campaigns.map((c) => ({ value: c.id, label: c.name }))}
        states={ref.stateOptions} cities={ref.cityOptions} niches={ref.nicheOptions}
        initial={{ source, campaignId: sp.campaign ?? "", campaignOnly: !!sp.campaign, downDirty: sp.source === "downDirty",
          favorites: sp.favorites === "1", eligibleToday: sp.eligible === "1" }} />
    </>
  );
}
