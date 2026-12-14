import "server-only";
import { cache } from "react";
import { prisma } from "./db";
import { getOwner } from "./auth";

export type Settings = {
  ownerName: string;
  companyName: string;
  defaultCountryId: string | null;
  defaultStateId: string | null;
  defaultCityId: string | null;
  timeZone: string;
  defaultBrandId: string | null;
  defaultPostingIntervalDays: number;
  theme: "dark" | "light" | "system";
  aiEnabled: boolean;
  aiProvider: "anthropic" | "openai";
  aiModel: string;
  metaEnabled: boolean;
  backupReminderDays: number;
  keepBackupSnapshots: number;
  pageSize: number;
};

export const DEFAULT_SETTINGS: Settings = {
  ownerName: "",
  companyName: "",
  defaultCountryId: null,
  defaultStateId: null,
  defaultCityId: null,
  timeZone: "America/Detroit",
  defaultBrandId: null,
  defaultPostingIntervalDays: 7,
  theme: "dark",
  aiEnabled: false,
  aiProvider: "anthropic",
  aiModel: "",
  metaEnabled: false,
  backupReminderDays: 7,
  keepBackupSnapshots: 10,
  pageSize: 50,
};

/** The signed-in member's settings, filled in with defaults. */
export const getSettings = cache(async (): Promise<Settings> => {
  const rows = await prisma.appSetting.findMany();
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  const me = await getOwner().catch(() => null);
  if (me) out.ownerName = me.name ?? me.username;
  for (const r of rows) if (r.key in DEFAULT_SETTINGS) out[r.key] = r.value;
  return out as Settings;
});

export async function saveSettings(patch: Partial<Settings>) {
  const me = await getOwner();
  if (!me) throw new Error("Not signed in");
  const ownerId = me.id;
  await prisma.$transaction(
    Object.entries(patch).map(([key, value]) =>
      prisma.appSetting.upsert({
        where: { ownerId_key: { ownerId, key } },
        create: { ownerId, key, value: value as never },
        update: { value: value as never },
      }),
    ),
  );
}

export function isValidTimeZone(tz: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
