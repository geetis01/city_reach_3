import { OpportunityForm } from "@/components/opportunities/opportunity-form";
import { EMPTY_OPP } from "@/components/opportunities/form-values";
import { PageHeader } from "@/components/ui/page-header";
import { oppFormOptions } from "@/lib/opp-form-data";
import { getSettings } from "@/lib/settings";
import { createOpportunityAction } from "../../master-list/actions";

export const metadata = { title: "Add opportunity" };

export default async function NewOpportunityPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const s = await getSettings();
  const opts = await oppFormOptions();
  const stateId = sp.state ?? s.defaultStateId ?? "";
  const cityId = sp.city ?? (stateId === s.defaultStateId ? s.defaultCityId ?? "" : "");
  const initial = {
    ...EMPTY_OPP, type: sp.type === "PAGE" ? "PAGE" as const : "GROUP" as const, stateId, cityId,
    url: sp.url ?? "", name: sp.name ?? "", categoryId: sp.category ?? "",
    nicheIds: sp.niche ? [sp.niche] : [],
  };
  return (
    <>
      <PageHeader title="Add Facebook opportunity" description="Record only what you have verified. Anything you have not checked stays “Not checked” or “Unknown”." />
      <OpportunityForm initial={initial} action={createOpportunityAction} submitLabel="Save opportunity" {...opts} />
    </>
  );
}
