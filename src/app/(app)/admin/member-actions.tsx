"use client";
import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { setLevelAction, setDisabledAction, resendVerificationAction } from "./actions";

export function MemberActions({ id, level, disabled, verified, self }: { id: string; level: "BEGINNER" | "PRO"; disabled: boolean; verified: boolean; self: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  const run = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) => start(async () => {
    const r = await fn();
    setMsg((r.ok ? r.message : r.error) ?? null);
    router.refresh();
  });
  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      {level === "PRO"
        ? <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => setLevelAction(id, "BEGINNER"))}>Make Beginner</Button>
        : <Button size="sm" disabled={pending} onClick={() => run(() => setLevelAction(id, "PRO"))}>Make Pro</Button>}
      {!verified ? <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => resendVerificationAction(id))}>Resend link</Button> : null}
      {!self ? <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setDisabledAction(id, !disabled))}>{disabled ? "Enable" : "Disable"}</Button> : null}
      {msg ? <span role="status" className="w-full text-right text-[11px] text-muted">{msg}</span> : null}
    </div>
  );
}
