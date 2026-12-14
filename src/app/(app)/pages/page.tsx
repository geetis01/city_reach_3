import { OpportunityListView } from "@/components/opportunities/list-view";
import { PageHeader } from "@/components/ui/page-header";
import { LinkButton } from "@/components/ui/button";

export const metadata = { title: "Facebook Pages" };

export default async function PagesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <>
      <PageHeader title="Facebook Pages" description="All tracked Facebook pages. Pages you manage can optionally publish through Meta's official Graph API (see Settings)."
        actions={<LinkButton href="/opportunities/new?type=PAGE">Add page</LinkButton>} />
      <OpportunityListView searchParams={await searchParams} fixed={{ type: "PAGE" }} hide={["type", "downDirty"]} scope="pages" />
    </>
  );
}
