import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { PageHeader } from "@/components/ui/page-header";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, Th, Td, Tr, Empty } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Post Builder" };

export default async function PostsPage({ searchParams }: { searchParams: Promise<{ view?: string; q?: string }> }) {
  const { view = "all", q } = await searchParams;
  const s = await getSettings();
  const where = {
    status: view === "archived" ? ("ARCHIVED" as const) : ("ACTIVE" as const),
    ...(view === "templates" ? { isTemplate: true } : view === "drafts" ? { isDraft: true } : {}),
    ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" as const } }, { body: { contains: q, mode: "insensitive" as const } }] } : {}),
  };
  const posts = await prisma.post.findMany({ where, orderBy: { updatedAt: "desc" }, include: { brand: true, campaign: true, _count: { select: { images: true, history: true } } }, take: 300 });
  const tabs = [["all", "All"], ["templates", "Templates"], ["drafts", "Drafts"], ["archived", "Archived"]];
  return (
    <>
      <PageHeader title="Post Builder" description="Write posts and reusable templates with images, links and localized variables."
        actions={<><LinkButton variant="secondary" href="/post-builder/new?template=1">New template</LinkButton><LinkButton href="/post-builder/new">New post</LinkButton></>} />
      <Card>
        <div className="flex flex-wrap items-center gap-1 border-b border-border px-3 py-2">
          {tabs.map(([k, l]) => <Link key={k} href={`/post-builder?view=${k}`} className={`rounded-md px-2.5 py-1 text-sm ${view === k ? "bg-accent-soft text-accent font-medium" : "text-muted hover:text-text"}`}>{l}</Link>)}
          <form className="ml-auto" action="/post-builder"><input type="hidden" name="view" value={view} /><input name="q" defaultValue={q} placeholder="Search posts" aria-label="Search posts" className="h-8 rounded-md border border-border bg-bg px-2 text-sm" /></form>
        </div>
        {posts.length ? (
          <Table>
            <thead><tr><Th>Title</Th><Th>Type</Th><Th>Brand</Th><Th>Campaign</Th><Th className="text-right">Images</Th><Th className="text-right">Times used</Th><Th>Updated</Th></tr></thead>
            <tbody>{posts.map((p) => (
              <Tr key={p.id}>
                <Td><Link href={`/post-builder/${p.id}`} className="font-medium hover:text-accent">{p.title}</Link><div className="text-xs text-muted line-clamp-1 max-w-md">{p.body}</div></Td>
                <Td className="space-x-1">{p.isTemplate ? <Badge tone="blue">Template</Badge> : <Badge>Post</Badge>}{p.isDraft ? <Badge tone="yellow">Draft</Badge> : null}</Td>
                <Td>{p.brand?.name ?? <span className="text-muted">—</span>}</Td>
                <Td>{p.campaign?.name ?? <span className="text-muted">—</span>}</Td>
                <Td className="text-right tabular">{p._count.images}</Td>
                <Td className="text-right tabular">{p._count.history}</Td>
                <Td className="text-xs text-muted whitespace-nowrap">{fmtDateTime(p.updatedAt, s.timeZone)}</Td>
              </Tr>
            ))}</tbody>
          </Table>
        ) : <Empty>Nothing here yet.</Empty>}
      </Card>
    </>
  );
}
