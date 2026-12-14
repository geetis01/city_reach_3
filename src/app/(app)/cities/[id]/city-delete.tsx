"use client";
import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/components/ui/confirm";
import { deleteCityAction } from "../actions";

export function CityDelete({ id, disabled }: { id: string; disabled: boolean }) {
  const router = useRouter();
  return (
    <ConfirmButton disabled={disabled} title="Delete this city?" body="Only empty cities can be deleted." confirmLabel="Delete city"
      onConfirm={() => deleteCityAction(id)} onDone={() => router.push("/cities")}>Delete</ConfirmButton>
  );
}
