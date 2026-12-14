import * as React from "react";
import { cn } from "@/lib/utils";

export const fieldClass =
  "w-full rounded-md border border-border bg-surface px-3 text-sm text-text placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-[var(--ring)] disabled:opacity-60";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(fieldClass, "h-9", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea className={cn(fieldClass, "py-2 min-h-24", className)} {...props} />;
}

export function Select({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <select className={cn(fieldClass, "h-9 pr-8", className)} {...props}>
      {children}
    </select>
  );
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("block text-xs font-medium text-muted mb-1", className)} {...props} />;
}

/**
 * Labeled form field. By default the caption is a <label> wrapping the control (implicit association).
 * Pass `htmlFor` to use an explicit association, or `group` for multi-control content (checkbox lists).
 */
export function Field({
  label, hint, children, className, htmlFor, group,
}: { label: string; hint?: React.ReactNode; children: React.ReactNode; className?: string; htmlFor?: string; group?: boolean }) {
  const caption = <span className="block text-xs font-medium text-muted mb-1">{label}</span>;
  const help = hint ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null;
  if (group) {
    return (
      <div role="group" aria-label={label} className={className}>
        {caption}{children}{help}
      </div>
    );
  }
  if (htmlFor) {
    return (
      <div className={className}>
        <Label htmlFor={htmlFor}>{label}</Label>
        {children}
        {help}
      </div>
    );
  }
  return (
    <div className={className}>
      <label className="block">{caption}{children}</label>
      {help}
    </div>
  );
}

export function Checkbox({ className, ...props }: React.ComponentProps<"input">) {
  return <input type="checkbox" className={cn("h-4 w-4 rounded border-border accent-[var(--accent)]", className)} {...props} />;
}
