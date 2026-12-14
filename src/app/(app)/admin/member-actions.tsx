"use client";
import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { setLevelAction, setDisabledAction, resendVerificationAction, deleteMemberAction } from "./actions";
import { ConfirmButton } from "@/components/ui/confirm";
import { Input } from "@/components/ui/input";

export function MemberActions({ id, name, level, disabled, verified, self }: { id: string; name: string; level: "BEGINNER" | "PRO"; disabled: boolean; verified: boolean; self: boolean }) {
  const [pending, start] = useTransition();
  const [typed, setTyped] = useState("");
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
      {!self ? (
        <ConfirmButton size="sm" variant="ghost" title={`Permanently delete ${name}?`} confirmLabel="Delete forever"
          body={<>
            <p>This removes the member and everything they saved: groups, brands, posts, campaigns, posting history and settings. It can&apos;t be undone.</p>
            <p className="mt-2">Type <strong>DELETE</strong> to confirm.</p>
            <Input className="mt-2" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Type DELETE to confirm" autoComplete="off" />
          </>}
          onConfirm={() => deleteMemberAction(id, typed)} onDone={() => { setTyped(""); router.refresh(); }}>
          Delete
        </ConfirmButton>
      ) : null}
      {msg ? <span role="status" className="w-full text-right text-[11px] text-muted">{msg}</span> : null}
    </div>
  );
}
