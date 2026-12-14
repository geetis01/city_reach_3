import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/ui/page-header";
import { LinkButton } from "@/components/ui/button";
import { AdForm } from "../ad-form";
import { saveAdAction } from "../actions";
import { AdActions } from "./ad-actions";

export default async function AdPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = await prisma.serviceAd.findUnique({ where: { id } });
  if (!a) notFound();
  const brands = await prisma.brand.findMany({ where: { status: "ACTIVE" }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  return (
    <>
      <PageHeader title={a.name} actions={<><LinkButton href={`/posting-center/new?ad=${a.id}`}>Post this ad</LinkButton><AdActions id={a.id} archived={a.status === "ARCHIVED"} /></>} />
      <AdForm isNew={false} brands={brands} action={saveAdAction.bind(null, a.id)} initial={{
        name: a.name, headline: a.headline ?? "", description: a.description ?? "", price: a.price !== null ? Number(a.price).toFixed(2) : "",
        website: a.website ?? "", callToAction: a.callToAction ?? "", brandId: a.brandId ?? "", category: a.category ?? "", imageId: a.imageId,
      }} />
    </>
  );
}
