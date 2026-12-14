"use client";
import { useState } from "react";
import { Button } from "./button";

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for browsers without async clipboard permission
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

export function CopyButton({ text, label = "Copy", size = "sm", variant = "secondary", onCopied }: {
  text: string; label?: string; size?: "sm" | "md"; variant?: "primary" | "secondary" | "outline"; onCopied?: () => void;
}) {
  const [done, setDone] = useState(false);
  return (
    <Button type="button" size={size} variant={variant} onClick={async () => {
      if (await copyText(text)) { setDone(true); onCopied?.(); setTimeout(() => setDone(false), 1500); }
    }}>
      {done ? "Copied ✓" : label}
    </Button>
  );
}
