"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm";
import { archiveAdAction, duplicateAdAction } from "../actions";

export function AdActions({ id, archived }: { id: string; archived: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <>
      <Button variant="secondary" disabled={pending} onClick={() => start(async () => { const r = await duplicateAdAction(id); if (r.id) router.push(`/service-ads/${r.id}`); })}>Duplicate</Button>
      {archived
        ? <Button variant="secondary" disabled={pending} onClick={() => start(async () => { await archiveAdAction(id, false); router.refresh(); })}>Restore</Button>
        : <ConfirmButton size="md" title="Archive this advertisement?" body="It will be hidden from the library and Posting Center. You can restore it later." confirmLabel="Archive"
            onConfirm={() => archiveAdAction(id, true)} onDone={() => router.refresh()}>Archive</ConfirmButton>}
    </>
  );
}
