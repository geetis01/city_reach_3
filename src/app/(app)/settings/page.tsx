import { requireOwner } from "@/lib/auth";
import { SUPPORT_EMAIL } from "@/lib/site";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { getRefData } from "@/lib/refdata";
import { getAiConfig } from "@/lib/ai";
import { APP_VERSION } from "@/lib/backup";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { saveSettingsAction, changePasswordAction, addCategoryAction } from "./actions";
import { SignOutEverywhere, CategoryDelete, DefaultsFields } from "./settings-client";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const me = await requireOwner();
  const s = await getSettings();
  const ref = await getRefData();
  const ai = await getAiConfig();
  const categories = await prisma.category.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { opportunities: { where: { ownerId: me.id } } } } } });
  const countries = await prisma.country.findMany({ orderBy: { name: "asc" } });
  let metaPages = 0;
  try { metaPages = Object.keys(JSON.parse(process.env.META_PAGE_TOKENS || "{}")).length; } catch { metaPages = -1; }
  const zones = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? ["America/Detroit"];
  const keySet = Boolean(process.env.AI_API_KEY || process.env.ANTHROPIC_API_KEY || process.env.OPENAI_API_KEY);

  return (
    <>
      <PageHeader title="Settings" description={`City Reach ${APP_VERSION}`} />
      <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 xl:grid-cols-[minmax(0,1fr)_380px]">
        <ActionForm action={saveSettingsAction} className="space-y-4">
          <Card>
            <CardHeader title="You and your business" />
            <div className="grid gap-3 p-4 sm:grid-cols-2">
              <Field label="Your name"><Input name="ownerName" defaultValue={s.ownerName} required /></Field>
              <Field label="Business name (optional)"><Input name="companyName" defaultValue={s.companyName} /></Field>
            </div>
          </Card>
          <Card>
            <CardHeader title="Defaults" description="Used when adding opportunities, campaigns and posts." />
            <div className="grid gap-3 p-4 sm:grid-cols-2">
              <DefaultsFields countries={countries.map((c) => ({ value: c.id, label: c.name }))} states={ref.states.map((x) => ({ value: x.id, label: x.name, countryId: x.countryId }))}
                cities={ref.cities.map((c) => ({ value: c.id, label: c.name, stateId: c.stateId }))}
                initial={{ country: s.defaultCountryId ?? "", state: s.defaultStateId ?? "", city: s.defaultCityId ?? "" }} />
              <Field label="Time zone" hint="Controls “today”, weekdays and dates everywhere.">
                <Input name="timeZone" list="zones" defaultValue={s.timeZone} required />
                <datalist id="zones">{zones.map((z) => <option key={z} value={z} />)}</datalist>
              </Field>
              <Field label="Default brand"><Select name="defaultBrandId" defaultValue={s.defaultBrandId ?? ""}><option value="">— None —</option>{ref.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
              <Field label="Default posting interval (days)" hint="Used when a group's rules don't state a minimum gap between posts.">
                <Input name="defaultPostingIntervalDays" type="number" min={0} max={365} defaultValue={s.defaultPostingIntervalDays} required />
              </Field>
              <Field label="Theme"><Select name="theme" defaultValue={s.theme}><option value="dark">Dark</option><option value="light">Light</option><option value="system">Follow system</option></Select></Field>
              <Field label="Rows per page"><Input name="pageSize" type="number" min={10} max={200} defaultValue={s.pageSize} /></Field>
            </div>
          </Card>
          {me.isAdmin ? (<>
          <Card id="ai">
            <CardHeader title="AI provider configuration" description="Optional. The app works fully without AI." actions={ai.config ? <Badge tone="green">Ready</Badge> : <Badge tone="gray">Not active</Badge>} />
            <div className="grid gap-3 p-4 sm:grid-cols-2">
              <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="aiEnabled" defaultChecked={s.aiEnabled} className="accent-[var(--accent)]" /> Enable AI writing assistance</label>
              <Field label="Provider"><Select name="aiProvider" defaultValue={s.aiProvider}><option value="anthropic">Anthropic (Claude)</option><option value="openai">OpenAI-compatible</option></Select></Field>
              <Field label="Model" hint="e.g. claude-sonnet-5-5. The AI_MODEL environment variable overrides this."><Input name="aiModel" defaultValue={s.aiModel} /></Field>
              <p className="text-xs text-muted sm:col-span-2">API key: {keySet ? <Badge tone="green">set on the server</Badge> : <Badge tone="yellow">not set</Badge>} — keys live only in server environment variables (AI_API_KEY), never in the browser or the database.{!ai.config && ai.reason ? ` Status: ${ai.reason}` : ""}</p>
            </div>
          </Card>
          <Card>
            <CardHeader title="Authorized Meta integration" description="Optional publishing to Facebook Pages you manage, through Meta's official Graph API. Groups are always posted manually." />
            <div className="space-y-2 p-4">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="metaEnabled" defaultChecked={s.metaEnabled} className="accent-[var(--accent)]" /> Enable Meta Page publishing</label>
              <p className="text-xs text-muted">Page tokens configured on the server (META_PAGE_TOKENS): {metaPages < 0 ? <Badge tone="red">invalid JSON</Badge> : <Badge tone={metaPages ? "green" : "gray"}>{metaPages} page{metaPages === 1 ? "" : "s"}</Badge>}. Add each Page&apos;s numeric ID to its record in City Reach.</p>
            </div>
          </Card>
          <Card>
            <CardHeader title="Backup preferences" />
            <div className="grid gap-3 p-4 sm:grid-cols-2">
              <Field label="Remind me to back up every (days)"><Input name="backupReminderDays" type="number" min={1} max={365} defaultValue={s.backupReminderDays} /></Field>
              <Field label="Restore points to keep in the database"><Input name="keepBackupSnapshots" type="number" min={1} max={100} defaultValue={s.keepBackupSnapshots} /></Field>
            </div>
          </Card>
          </>) : (<>
            <input type="hidden" name="aiProvider" value={s.aiProvider} /><input type="hidden" name="aiModel" value={s.aiModel} />
            <input type="hidden" name="backupReminderDays" value={s.backupReminderDays} /><input type="hidden" name="keepBackupSnapshots" value={s.keepBackupSnapshots} />
          </>)}
          <div className="flex justify-end"><Button type="submit">Save settings</Button></div>
        </ActionForm>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Your account" />
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 p-4 text-sm">
              <dt className="text-muted">Username</dt><dd>{me.username}</dd>
              <dt className="text-muted">Email</dt><dd className="break-all">{me.email}</dd>
              <dt className="text-muted">Level</dt><dd>{me.isAdmin ? <Badge tone="green">Admin</Badge> : me.level === "PRO" ? <Badge tone="green">Pro</Badge> : <Badge tone="gray">Beginner</Badge>}</dd>
            </dl>
            {!me.isAdmin && me.level !== "PRO" ? <p className="border-t border-border p-4 text-xs text-muted">Pro unlocks the full Master List. Email <a className="text-accent underline" href={`mailto:${SUPPORT_EMAIL}?subject=City%20Reach%20Pro%20upgrade`}>{SUPPORT_EMAIL}</a> to upgrade (free).</p> : null}
          </Card>
          <Card>
            <CardHeader title="Change password" />
            <ActionForm action={changePasswordAction} resetOnSuccess className="space-y-3 p-4">
              <Field label="Current password"><Input name="current" type="password" autoComplete="current-password" required /></Field>
              <Field label="New password" hint="At least 12 characters with upper-case, lower-case and a number."><Input name="next" type="password" autoComplete="new-password" required minLength={12} /></Field>
              <Field label="Confirm new password"><Input name="confirm" type="password" autoComplete="new-password" required /></Field>
              <Button type="submit">Change password</Button>
            </ActionForm>
            <div className="border-t border-border p-4"><SignOutEverywhere /></div>
          </Card>
          <Card>
            <CardHeader title="Categories" />
            <ul className="divide-y divide-border">{categories.map((c) => (
              <li key={c.id} className="flex items-center justify-between px-4 py-1.5 text-sm"><span>{c.name} <span className="text-xs text-muted">({c._count.opportunities})</span></span>{me.isAdmin ? <CategoryDelete id={c.id} disabled={c._count.opportunities > 0} /> : null}</li>
            ))}</ul>
            {me.isAdmin ? (
              <ActionForm action={addCategoryAction} resetOnSuccess className="flex gap-2 border-t border-border p-4">
                <Input name="name" placeholder="New category" required aria-label="New category" /><Button type="submit" variant="secondary">Add</Button>
              </ActionForm>
            ) : <p className="border-t border-border p-4 text-xs text-muted">Categories are shared by all members. Numbers show how many of your own groups and pages use each one.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
