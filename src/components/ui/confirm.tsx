"use client";
import * as React from "react";
import { useRef, useState, useTransition } from "react";
import { Button } from "./button";
import type { ActionResult } from "@/lib/action";

/**
 * Runs `onConfirm` only after the owner confirms in a dialog. Used for every destructive action.
 */
export function ConfirmButton({
  children, title, body, confirmLabel = "Confirm", onConfirm, variant = "danger", size = "sm", className, disabled, onDone,
}: {
  children: React.ReactNode; title: string; body?: React.ReactNode; confirmLabel?: string;
  onConfirm: () => Promise<ActionResult | void>; variant?: "danger" | "primary" | "secondary" | "outline" | "ghost";
  size?: "sm" | "md"; className?: string; disabled?: boolean; onDone?: (r: ActionResult | void) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Button type="button" variant={variant} size={size} className={className} disabled={disabled} onClick={() => { setError(null); ref.current?.showModal(); }}>
        {children}
      </Button>
      <dialog ref={ref} className="m-auto w-[min(92vw,440px)] rounded-lg border border-border bg-surface p-0 text-text shadow-2xl">
        <div className="p-5">
          <h3 className="text-base font-semibold">{title}</h3>
          {body ? <div className="mt-2 text-sm text-muted">{body}</div> : null}
          {error ? <p role="alert" className="mt-3 text-sm text-red-500">{error}</p> : null}
        </div>
        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
          <Button type="button" variant="ghost" onClick={() => ref.current?.close()}>Cancel</Button>
          <Button type="button" variant={variant === "danger" ? "danger" : "primary"} disabled={pending}
            onClick={() => start(async () => {
              const r = await onConfirm();
              if (r && !r.ok) { setError(r.error ?? "Something went wrong"); return; }
              ref.current?.close();
              onDone?.(r);
            })}>
            {pending ? "Working…" : confirmLabel}
          </Button>
        </div>
      </dialog>
    </>
  );
}
