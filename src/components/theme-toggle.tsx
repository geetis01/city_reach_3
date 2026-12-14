"use client";
import { Moon, Sun } from "lucide-react";
import { setThemeAction } from "@/app/(app)/settings/actions";

export function ThemeToggle({ current }: { current: string }) {
  const next = current === "light" ? "dark" : "light";
  return (
    <button aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}
      className="flex h-8 w-8 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-text"
      onClick={async () => {
        document.documentElement.classList.toggle("dark", next === "dark");
        await setThemeAction(next);
      }}>
      {current === "light" ? <Moon size={16} /> : <Sun size={16} />}
    </button>
  );
}
