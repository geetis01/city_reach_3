import { Marked } from "marked";
import { requireOwner } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { SUPPORT_EMAIL } from "@/lib/site";
import { TRAINING_ADMIN, TRAINING_MEMBER } from "@/content/training";

export const metadata = { title: "Training Guide" };

const slug = (t: string) => t.toLowerCase().replace(/<[^>]+>/g, "").replace(/&[a-z]+;/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// The guide is our own trusted Markdown (docs/training.md), rendered on the server.
function render(md: string) {
  const toc: { id: string; text: string }[] = [];
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens);
        const id = slug(html);
        if (depth === 2) toc.push({ id, text: html.replace(/<[^>]+>/g, "") });
        return `<h${depth} id="${id}">${html}</h${depth}>`;
      },
      link({ href, tokens }) {
        const text = this.parser.parseInline(tokens);
        return `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;
      },
    },
  });
  return { html: marked.parse(md, { async: false }) as string, toc };
}

export default async function TrainingPage() {
  const me = await requireOwner();
  const { html, toc } = render(me.isAdmin ? `${TRAINING_MEMBER}\n\n${TRAINING_ADMIN}` : TRAINING_MEMBER);
  return (
    <>
      <PageHeader title="Training Guide" description="How to get started quickly and get the most out of City Reach." />
      <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 lg:grid-cols-[14rem_1fr]">
        <nav aria-label="Guide sections" className="lg:sticky lg:top-4 lg:self-start">
          <Card className="p-3">
            <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Sections</div>
            <ul className="space-y-1 text-sm">
              {toc.map((t) => <li key={t.id}><a href={`#${t.id}`} className="hover:text-accent">{t.text}</a></li>)}
            </ul>
          </Card>
        </nav>
        <Card className="p-5">
          <article className="guide" dangerouslySetInnerHTML={{ __html: html }} />
          <p className="mt-6 border-t border-border pt-3 text-xs text-muted">Questions? Email <a className="text-accent underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
        </Card>
      </div>
    </>
  );
}
