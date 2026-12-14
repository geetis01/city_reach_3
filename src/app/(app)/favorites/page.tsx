import { OpportunityListView } from "@/components/opportunities/list-view";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Favorites" };

export default async function FavoritesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <>
      <PageHeader title="Favorites" description="Starred groups and pages. Favorites are the same master records — edits here change the master list." />
      <OpportunityListView searchParams={await searchParams} fixed={{ favorite: "1" }} hide={["favorite"]} scope="favorites"
        emptyText="No favorites yet. Click the star next to any group or page to add it here." />
    </>
  );
}
