import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { isEligibleToday, WEEKDAYS } from "@/lib/eligibility";
import { similarRecent } from "@/lib/posting";
import { metaStatus } from "@/lib/meta";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { QueueWorkspace, type WorkItem } from "./workspace";

export default async function QueuePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ item?: string; show?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const s = await getSettings();
  const q = await prisma.postingQueue.findUnique({
    where: { id },
    include: {
      campaign: true,
      post: { include: { images: { orderBy: { position: "asc" }, select: { assetId: true } } } },
      serviceAd: { select: { name: true, imageId: true } },
      items: { orderBy: { position: "asc" }, include: { opportunity: { include: { city: true, state: true } } } },
    },
  });
  if (!q) notFound();
  const imageIds = q.post ? q.post.images.map((i) => i.assetId) : q.serviceAd?.imageId ? [q.serviceAd.imageId] : [];
  const current = q.items.find((i) => i.id === sp.item) ?? q.items.find((i) => i.status === "READY_TO_POST") ?? q.items[0];
  const similar = current ? await similarRecent(current.opportunityId, current.renderedContent, current.historyId) : [];
  const meta = current?.opportunity.type === "PAGE" ? await metaStatus(current.opportunity.metaPageId) : { ready: false, reason: "" };

  const items: WorkItem[] = q.items.map((i) => {
    const o = i.opportunity;
    return {
      id: i.id, status: i.status, content: i.renderedContent,
      opp: {
        id: o.id, name: o.name, url: o.url, type: o.type, place: [o.city?.name, o.state.abbreviation ?? o.state.name].filter(Boolean).join(", "),
        membershipStatus: o.membershipStatus, joinApproval: o.joinApproval, postApproval: o.postApproval,
        businessPromotions: o.businessPromotions, affiliatePromotions: o.affiliatePromotions, externalLinks: o.externalLinks, imagePosts: o.imagePosts, videoPosts: o.videoPosts,
        days: o.allowedPostingDays.map((d) => WEEKDAYS[d]).join(", "), minDays: o.minDaysBetweenPosts, freqNote: o.postingFrequencyNote, rules: o.groupRules,
        lastPosted: o.lastPostedAt ? fmtDateTime(o.lastPostedAt, s.timeZone) : null, nextEligible: o.nextEligibleAt ? fmtDate(o.nextEligibleAt, s.timeZone) : null,
        eligibleToday: isEligibleToday(o, s.timeZone), archived: o.status === "ARCHIVED", notes: o.notes,
      },
    };
  });

  return (
    <QueueWorkspace
      queue={{ id: q.id, name: q.name, status: q.status, campaign: q.campaign?.name ?? null, source: q.post?.title ?? q.serviceAd?.name ?? "—", postId: q.postId, videoUrl: q.post?.videoUrl ?? null }}
      items={items} currentId={current?.id ?? null} imageIds={imageIds} defaultInterval={s.defaultPostingIntervalDays}
      similar={similar.map((x) => ({ when: fmtDateTime(x.occurredAt, s.timeZone), score: Math.round(x.score * 100), status: x.status }))}
      meta={{ ready: meta.ready, reason: meta.reason ?? "" }} />
  );
}
