import { PageHeader } from "@/components/ui/page-header";
import { getSettings } from "@/lib/settings";
import { getAiConfig } from "@/lib/ai";
import { postContext } from "@/lib/post-context";
import { PostEditor } from "../post-editor";
import { savePostAction } from "../actions";

export const metadata = { title: "New post" };

export default async function NewPostPage({ searchParams }: { searchParams: Promise<{ brand?: string; campaign?: string; template?: string }> }) {
  const sp = await searchParams;
  const s = await getSettings();
  const ctx = await postContext();
  const ai = await getAiConfig();
  return (
    <>
      <PageHeader title={sp.template ? "New template" : "New post"} />
      <PostEditor action={savePostAction.bind(null, null)} {...ctx} defaultCityId={s.defaultCityId} aiReady={!!ai.config}
        initial={{ title: "", body: "", isTemplate: !!sp.template, websiteUrl: "", callToAction: "", videoUrl: "", hashtags: "",
          brandId: sp.brand ?? s.defaultBrandId ?? "", campaignId: sp.campaign ?? "", images: [] }} />
    </>
  );
}
