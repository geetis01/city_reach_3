import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Empty } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { CAMPAIGN_STATUS } from "@/lib/labels";
import { BrandForm } from "../brand-form";
import { saveBrandAction, uploadBrandImagesAction } from "../actions";
import { BrandArchive, MediaDelete } from "./brand-client";

export default async function BrandPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = await prisma.brand.findUnique({
    where: { id },
    include: {
      media: { orderBy: { createdAt: "desc" }, select: { id: true, filename: true, sizeBytes: true } },
      campaigns: { orderBy: { createdAt: "desc" }, select: { id: true, name: true, status: true } },
      posts: { where: { status: "ACTIVE" }, orderBy: { updatedAt: "desc" }, select: { id: true, title: true, isTemplate: true } },
      serviceAds: { select: { id: true, name: true } },
    },
  });
  if (!b) notFound();
  return (
    <>
      <PageHeader title={b.name} actions={<BrandArchive id={b.id} archived={b.status === "ARCHIVED"} />} />
      <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Card>
            <CardHeader title="Brand details" />
            <BrandForm isNew={false} action={saveBrandAction.bind(null, b.id)} initial={{
              name: b.name, website: b.website ?? "", description: b.description ?? "", contactEmail: b.contactEmail ?? "", phone: b.phone ?? "",
              primaryColor: b.primaryColor ?? "", secondaryColor: b.secondaryColor ?? "", defaultCta: b.defaultCta ?? "", logoId: b.logoId,
            }} />
          </Card>
          <Card>
            <CardHeader title="Saved images" description="Images available to this brand's posts and ads." />
            <ActionForm action={uploadBrandImagesAction.bind(null, b.id)} resetOnSuccess className="flex flex-wrap items-center gap-2 border-b border-border p-4" encType="multipart/form-data">
              <input type="file" name="images" multiple accept="image/png,image/jpeg,image/gif,image/webp" className="text-sm" required aria-label="Images to upload" />
              <Button type="submit" size="sm" variant="secondary">Upload</Button>
            </ActionForm>
            {b.media.length ? (
              <div className="grid grid-cols-3 gap-3 p-4 sm:grid-cols-5">
                {b.media.map((m) => (
                  <figure key={m.id} className="rounded border border-border p-1">
                    <a href={`/api/media/${m.id}`} target="_blank" rel="noopener noreferrer"><img src={`/api/media/${m.id}`} alt={m.filename} className="aspect-square w-full rounded object-cover" /></a>
                    <figcaption className="mt-1 flex items-center justify-between gap-1 text-[10px] text-muted"><span className="truncate">{m.filename}</span><MediaDelete id={m.id} /></figcaption>
                  </figure>
                ))}
              </div>
            ) : <Empty>No images yet.</Empty>}
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader title="Campaigns" actions={<Link className="text-xs text-accent" href={`/campaigns/new?brand=${b.id}`}>New campaign</Link>} />
            {b.campaigns.length ? <ul className="p-4 space-y-1.5 text-sm">{b.campaigns.map((c) => (
              <li key={c.id} className="flex justify-between gap-2"><Link className="hover:text-accent" href={`/campaigns/${c.id}`}>{c.name}</Link><Badge tone={CAMPAIGN_STATUS[c.status].tone}>{CAMPAIGN_STATUS[c.status].label}</Badge></li>
            ))}</ul> : <Empty>No campaigns.</Empty>}
          </Card>
          <Card>
            <CardHeader title="Posts & templates" actions={<Link className="text-xs text-accent" href={`/post-builder/new?brand=${b.id}`}>New post</Link>} />
            {b.posts.length ? <ul className="p-4 space-y-1.5 text-sm">{b.posts.map((p) => (
              <li key={p.id} className="flex justify-between gap-2"><Link className="hover:text-accent" href={`/post-builder/${p.id}`}>{p.title}</Link>{p.isTemplate ? <Badge tone="blue">Template</Badge> : null}</li>
            ))}</ul> : <Empty>No posts.</Empty>}
          </Card>
          <Card>
            <CardHeader title="Service ads" />
            {b.serviceAds.length ? <ul className="p-4 space-y-1.5 text-sm">{b.serviceAds.map((a) => (
              <li key={a.id}><Link className="hover:text-accent" href={`/service-ads/${a.id}`}>{a.name}</Link></li>
            ))}</ul> : <Empty>No ads.</Empty>}
          </Card>
        </div>
      </div>
    </>
  );
}
