import { OpportunityListView } from "@/components/opportunities/list-view";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";

export const metadata = { title: "Down & Dirty" };

export default async function DownAndDirtyPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <>
      <PageHeader title="Down & Dirty"
        description={<>The lowest-friction groups: <strong>joining</strong> and <strong>posting</strong> are both confirmed to need <Badge tone="green" dot>No approval</Badge>. Groups marked <Badge tone="yellow" dot>Not checked</Badge> never qualify automatically. Use &ldquo;More filters&rdquo; to require confirmed permission for business promotions, links or images.</>}
        actions={<LinkButton href="/posting-center/new?source=downDirty">Post to Down & Dirty</LinkButton>} />
      <OpportunityListView searchParams={await searchParams} fixed={{ downDirty: "1", type: "GROUP" }} hide={["type", "joinApproval", "postApproval", "downDirty"]} scope="downdirty" showPromo
        emptyText="No groups qualify yet. A group appears here once both its joining and posting approval are confirmed as “No approval”." />
    </>
  );
}
