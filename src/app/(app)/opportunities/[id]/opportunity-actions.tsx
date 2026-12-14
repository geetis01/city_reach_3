"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm";
import { archiveOpportunityAction, toggleFavoriteAction } from "@/app/(app)/master-list/actions";

export function OpportunityActions({ id, archived, favorite }: { id: string; archived: boolean; favorite: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <>
      <Button variant="secondary" disabled={pending} onClick={() => start(async () => { await toggleFavoriteAction(id); router.refresh(); })}>
        <Star size={14} fill={favorite ? "currentColor" : "none"} className={favorite ? "text-amber-400" : ""} /> {favorite ? "Favorited" : "Favorite"}
      </Button>
      {archived ? (
        <Button variant="secondary" disabled={pending} onClick={() => start(async () => { await archiveOpportunityAction(id, false); router.refresh(); })}>Restore</Button>
      ) : (
        <ConfirmButton size="md" title="Archive this opportunity?" body="It will be hidden from lists, campaigns queues and the dashboard. Posting history is kept and you can restore it later."
          confirmLabel="Archive" onConfirm={() => archiveOpportunityAction(id, true)} onDone={() => router.refresh()}>Archive</ConfirmButton>
      )}
    </>
  );
}
