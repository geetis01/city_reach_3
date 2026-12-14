import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { BrandForm } from "../brand-form";
import { saveBrandAction } from "../actions";

export const metadata = { title: "Add brand" };

export default function NewBrandPage() {
  return (
    <>
      <PageHeader title="Add brand" />
      <Card className="max-w-3xl">
        <BrandForm isNew action={saveBrandAction.bind(null, null)}
          initial={{ name: "", website: "", description: "", contactEmail: "", phone: "", primaryColor: "", secondaryColor: "", defaultCta: "", logoId: null }} />
      </Card>
    </>
  );
}
