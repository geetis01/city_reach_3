import { prisma } from "@/lib/db";
import { getRefData } from "@/lib/refdata";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Select, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ImportWizard } from "./import-wizard";

export const metadata = { title: "Import/Export" };

export default async function ImportExportPage() {
  const ref = await getRefData();
  const total = await prisma.opportunity.count();
  return (
    <>
      <PageHeader title="Import / Export" description="Bring lists in with column mapping, preview, duplicate detection and validation. Nothing is written until you confirm, and existing records are never overwritten silently." />
      <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 xl:grid-cols-[minmax(0,1fr)_340px]">
        <ImportWizard />
        <div className="space-y-4">
          <Card>
            <CardHeader title="Export" description={`${total.toLocaleString()} opportunities in the master list`} />
            <form action="/api/export" method="get" className="space-y-3 p-4">
              <input type="hidden" name="all" value="1" />
              <div><Label htmlFor="ex-state">State</Label><Select id="ex-state" name="state" defaultValue=""><option value="">All states</option>{ref.states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
              <div><Label htmlFor="ex-type">Type</Label><Select id="ex-type" name="type" defaultValue=""><option value="">Groups and pages</option><option value="GROUP">Groups</option><option value="PAGE">Pages</option></Select></div>
              <div><Label htmlFor="ex-fmt">Format</Label><Select id="ex-fmt" name="format" defaultValue="csv"><option value="csv">CSV</option><option value="json">JSON</option></Select></div>
              <Button type="submit" variant="secondary">Download export</Button>
              <p className="text-xs text-muted">Includes active and archived records. For any other subset, filter the Master List and use “Export these results”, or select rows and “Export selected”.</p>
            </form>
          </Card>
          <Card>
            <CardHeader title="Other downloads" />
            <ul className="space-y-2 p-4 text-sm">
              <li><a className="text-accent hover:underline" href="/api/export?entity=template">CSV import template</a></li>
              <li><a className="text-accent hover:underline" href="/api/export?entity=history&format=csv">Posting history (CSV)</a></li>
              <li><a className="text-accent hover:underline" href="/api/export?entity=history&format=json">Posting history (JSON)</a></li>
              <li><a className="text-accent hover:underline" href="/backups">Complete database backup →</a></li>
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
