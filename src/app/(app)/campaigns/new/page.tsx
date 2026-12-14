import { PageHeader } from "@/components/ui/page-header";
import { campaignFormOptions } from "@/lib/campaign-form-data";
import { getSettings } from "@/lib/settings";
import { CampaignForm } from "../campaign-form";
import { saveCampaignAction } from "../actions";

export const metadata = { title: "New campaign" };

export default async function NewCampaignPage({ searchParams }: { searchParams: Promise<{ brand?: string }> }) {
  const sp = await searchParams;
  const s = await getSettings();
  return (
    <>
      <PageHeader title="New campaign" />
      <CampaignForm isNew action={saveCampaignAction.bind(null, null)} {...await campaignFormOptions()}
        initial={{ name: "", description: "", brandId: sp.brand ?? s.defaultBrandId ?? "", targetAudience: "", startDate: "", endDate: "", status: "PLANNED",
          postingGoal: "", notes: "", businessName: "", website: "", offer: "", price: "", contactEmail: "", phone: "", callToAction: "",
          stateIds: s.defaultStateId ? [s.defaultStateId] : [], cityIds: [], templateIds: [] }} />
    </>
  );
}
