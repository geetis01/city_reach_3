import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/ui/page-header";
import { AdForm } from "../ad-form";
import { saveAdAction } from "../actions";

export const metadata = { title: "New advertisement" };

export default async function NewAdPage() {
  const brands = await prisma.brand.findMany({ where: { status: "ACTIVE" }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  return (
    <>
      <PageHeader title="New advertisement" />
      <AdForm isNew brands={brands} action={saveAdAction.bind(null, null)}
        initial={{ name: "", headline: "", description: "", price: "", website: "", callToAction: "", brandId: "", category: "", imageId: null }} />
    </>
  );
}
