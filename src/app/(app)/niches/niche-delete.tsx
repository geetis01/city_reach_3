"use client";
import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/components/ui/confirm";
import { deleteNicheAction } from "./actions";

export function NicheDelete({ id, name, shared, uses }: { id: string; name: string; shared: boolean; uses: number }) {
  const router = useRouter();
  return (
    <ConfirmButton size="sm" variant="ghost" title={`Delete the niche "${name}"?`} confirmLabel="Delete"
      body={<>{shared ? "This shared niche disappears for every member. " : ""}{uses ? `${uses} of your groups lose this tag; ` : ""}the groups themselves are kept.</>}
      onConfirm={() => deleteNicheAction(id)} onDone={() => router.refresh()}>
      Delete
    </ConfirmButton>
  );
}
