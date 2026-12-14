import Link from "next/link";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/ui/page-header";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, Th, Td, Tr, Empty } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Service Ads" };

export default async function AdsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const ads = await prisma.serviceAd.findMany({ where: { status: status === "ARCHIVED" ? "ARCHIVED" : "ACTIVE" }, orderBy: { name: "asc" }, include: { brand: true } });
  return (
    <>
      <PageHeader title="Service Advertisement Library" description="Reusable advertisements for the Posting Center."
        actions={<><LinkButton variant="secondary" href={status === "ARCHIVED" ? "/service-ads" : "/service-ads?status=ARCHIVED"}>{status === "ARCHIVED" ? "Show active" : "Show archived"}</LinkButton><LinkButton href="/service-ads/new">New advertisement</LinkButton></>} />
      <Card>
        {ads.length ? (
          <Table>
            <thead><tr><Th>Advertisement</Th><Th>Headline</Th><Th className="text-right">Price</Th><Th>Brand</Th><Th>Category</Th><Th>Image</Th><Th /></tr></thead>
            <tbody>{ads.map((a) => (
              <Tr key={a.id}>
                <Td><Link className="font-medium hover:text-accent" href={`/service-ads/${a.id}`}>{a.name}</Link></Td>
                <Td className="text-muted">{a.headline ?? "—"}</Td>
                <Td className="text-right tabular">{a.price !== null ? `$${Number(a.price).toFixed(2)}` : "—"}</Td>
                <Td>{a.brand?.name ?? <span className="text-muted">—</span>}</Td>
                <Td className="text-muted">{a.category ?? "—"}</Td>
                <Td>{a.imageId ? <Badge tone="green">Yes</Badge> : <Badge>None</Badge>}</Td>
                <Td className="text-right"><Link className="text-xs text-accent hover:underline" href={`/posting-center/new?ad=${a.id}`}>Post this ad</Link></Td>
              </Tr>
            ))}</tbody>
          </Table>
        ) : <Empty>No advertisements.</Empty>}
      </Card>
    </>
  );
}
