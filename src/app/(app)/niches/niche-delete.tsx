"use client";
import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/components/ui/confirm";
import { deleteNicheAction } from "./actions";

export function NicheDelete({ id, name, uses }: { id: string; name: string; uses: number }) {
  const router = useRouter();
  return (
    <ConfirmButton size="sm" variant="ghost" title={`Delete the niche "${name}"?`} confirmLabel="Delete"
      body={<>{"This niche disappears from the list for every member. "}{uses ? `${uses} of your groups lose this tag; ` : ""}the groups themselves are kept.</>}
      onConfirm={() => deleteNicheAction(id)} onDone={() => router.refresh()}>
      Delete
    </ConfirmButton>
  );
}
