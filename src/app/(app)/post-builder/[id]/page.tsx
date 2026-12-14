import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/ui/page-header";
import { getSettings } from "@/lib/settings";
import { getAiConfig } from "@/lib/ai";
import { postContext } from "@/lib/post-context";
import { Badge } from "@/components/ui/badge";
import { PostEditor } from "../post-editor";
import { savePostAction } from "../actions";

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await prisma.post.findUnique({ where: { id }, include: { images: { orderBy: { position: "asc" }, include: { asset: { select: { id: true, filename: true } } } } } });
  if (!p) notFound();
  const s = await getSettings();
  const ctx = await postContext();
  const ai = await getAiConfig();
  return (
    <>
      <PageHeader title={p.title} description={<span className="flex gap-1.5">{p.isTemplate ? <Badge tone="blue">Template</Badge> : <Badge>Post</Badge>}{p.isDraft ? <Badge tone="yellow">Draft</Badge> : null}{p.status === "ARCHIVED" ? <Badge tone="gray">Archived</Badge> : null}</span>} />
      <PostEditor key={p.updatedAt.toISOString()} action={savePostAction.bind(null, p.id)} {...ctx} defaultCityId={s.defaultCityId} aiReady={!!ai.config}
        initial={{ id: p.id, title: p.title, body: p.body, isTemplate: p.isTemplate, websiteUrl: p.websiteUrl ?? "", callToAction: p.callToAction ?? "",
          videoUrl: p.videoUrl ?? "", hashtags: p.hashtags ?? "", brandId: p.brandId ?? "", campaignId: p.campaignId ?? "",
          images: p.images.map((i) => ({ id: i.asset.id, filename: i.asset.filename })), status: p.status }} />
    </>
  );
}
