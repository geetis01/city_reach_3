"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm";
import { archiveBrandAction, deleteMediaAction } from "../actions";

export function BrandArchive({ id, archived }: { id: string; archived: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (archived) return <Button variant="secondary" disabled={pending} onClick={() => start(async () => { await archiveBrandAction(id, false); router.refresh(); })}>Restore brand</Button>;
  return <ConfirmButton size="md" title="Archive this brand?" body="Its campaigns, posts and history are kept. Archived brands are hidden from pickers." confirmLabel="Archive"
    onConfirm={() => archiveBrandAction(id, true)} onDone={() => router.refresh()}>Archive brand</ConfirmButton>;
}

export function MediaDelete({ id }: { id: string }) {
  const router = useRouter();
  return <ConfirmButton variant="ghost" className="h-5 w-5 p-0" title="Delete this image?" body="Images in use by a post, ad or logo cannot be deleted." confirmLabel="Delete"
    onConfirm={() => deleteMediaAction(id)} onDone={() => router.refresh()}><X size={12} aria-label="Delete image" /></ConfirmButton>;
}
