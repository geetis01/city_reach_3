"use client";
import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/components/ui/confirm";
import { deleteRegionAction } from "./actions";

export function RegionDelete({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  return (
    <ConfirmButton variant="ghost" title={`Delete region "${name}"?`} body="Only the grouping is removed. Cities and opportunities are not changed." confirmLabel="Delete region"
      onConfirm={() => deleteRegionAction(id)} onDone={() => router.refresh()}>Delete</ConfirmButton>
  );
}
