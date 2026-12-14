import { OpportunityListView } from "@/components/opportunities/list-view";
import { PageHeader } from "@/components/ui/page-header";
import { LinkButton } from "@/components/ui/button";

export const metadata = { title: "Facebook Groups" };

export default async function GroupsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <>
      <PageHeader title="Facebook Groups" description="All tracked Facebook groups." actions={<LinkButton href="/opportunities/new?type=GROUP">Add group</LinkButton>} />
      <OpportunityListView searchParams={await searchParams} fixed={{ type: "GROUP" }} hide={["type"]} scope="groups" />
    </>
  );
}
