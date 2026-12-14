import Link from "next/link";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/ui/page-header";
import { LinkButton } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Brands" };

export default async function BrandsPage() {
  const brands = await prisma.brand.findMany({
    orderBy: [{ status: "asc" }, { name: "asc" }],
    include: { _count: { select: { campaigns: true, posts: true, media: true, serviceAds: true } } },
  });
  return (
    <>
      <PageHeader title="Brands" description="Your brands. Each brand keeps its own logo, website, colors, call to action, templates, campaigns and images."
        actions={<LinkButton href="/brands/new">Add brand</LinkButton>} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {brands.map((b) => (
          <Link key={b.id} href={`/brands/${b.id}`} className="group rounded-lg border border-border bg-surface p-4 hover:border-accent">
            <div className="flex items-center gap-3">
              {b.logoId ? <img src={`/api/media/${b.logoId}`} alt="" className="h-10 w-10 rounded object-contain bg-white" />
                : <div className="h-10 w-10 rounded grid place-items-center text-sm font-semibold text-white" style={{ background: b.primaryColor ?? "#233049" }}>{b.name.slice(0, 2).toUpperCase()}</div>}
              <div className="min-w-0">
                <div className="font-medium truncate group-hover:text-accent">{b.name}</div>
                <div className="text-xs text-muted truncate">{b.website ?? "No website set"}</div>
              </div>
              {b.status === "ARCHIVED" ? <Badge tone="gray" className="ml-auto">Archived</Badge> : null}
            </div>
            <div className="mt-3 flex gap-3 text-xs text-muted">
              <span>{b._count.campaigns} campaigns</span><span>{b._count.posts} posts</span><span>{b._count.serviceAds} ads</span><span>{b._count.media} images</span>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
