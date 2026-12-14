"use client";
import * as React from "react";
import { startTransition, useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import type { ActionResult } from "@/lib/action";
import { cn } from "@/lib/utils";

type Props = Omit<React.FormHTMLAttributes<HTMLFormElement>, "action"> & {
  action: (prev: ActionResult | null, fd: FormData) => Promise<ActionResult>;
  resetOnSuccess?: boolean;
  /** Navigate here on success ("{id}" is replaced with the created id). */
  successHref?: string;
  onResult?: (r: ActionResult) => void;
};

export function ActionForm({ action, resetOnSuccess, successHref, onResult, className, children, ...rest }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (!state) return;
    onResult?.(state);
    if (state.ok) {
      if (resetOnSuccess) ref.current?.reset();
      if (successHref && (!successHref.includes("{id}") || state.id)) router.push(successHref.replace("{id}", state.id ?? ""));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return (
    <form ref={ref} aria-busy={pending} {...rest}
      onSubmit={(e) => {
        // Submit manually so React does not auto-reset the form: on errors the owner's input stays,
        // and edit forms keep the saved values. Successful creates reset only when asked.
        e.preventDefault();
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
        const fd = new FormData(e.currentTarget, submitter);
        startTransition(() => formAction(fd));
      }}>
      <fieldset disabled={pending} className={cn("min-w-0", className)}>{children}</fieldset>
      <FormMessage state={state} />
    </form>
  );
}

export function FormMessage({ state }: { state: ActionResult | null }) {
  if (!state || (!state.error && !state.message)) return null;
  return (
    <p role={state.ok ? "status" : "alert"} className={cn("mt-3 text-sm rounded-md px-3 py-2",
      state.ok ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-red-500/10 text-red-700 dark:text-red-300")}>
      {state.ok ? state.message : state.error}
    </p>
  );
}
