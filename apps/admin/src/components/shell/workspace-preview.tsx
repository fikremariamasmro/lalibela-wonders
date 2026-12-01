import type { ReactNode } from "react";
import { ExternalLink, type LucideIcon } from "lucide-react";
import { Badge } from "@lalibela/ui";
import { PageHeader } from "./page-header";

export interface PlannedScreen { icon: LucideIcon; title: string; text: string; phase: string }

/** A workspace whose screens aren't built yet: its public site, and what is planned, so the structure is clear from day one. */
export function WorkspacePreview({ title, description, site, siteLabel, siteState, planned, plannedTitle, children }: {
  title: string; description: string; site: string; siteLabel: string; siteState: string; planned: PlannedScreen[]; plannedTitle: string; children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={title} description={description} />
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5"
        style={{ borderColor: "var(--border)", background: "linear-gradient(120deg, var(--card) 60%, var(--secondary))" }}>
        <div className="flex flex-col gap-1">
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--muted-foreground)" }}>{siteLabel}</span>
          <a href={site} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:underline" style={{ fontSize: 15, fontWeight: 700, color: "var(--primary)" }}>
            {site.replace(/^https?:\/\//, "")}<ExternalLink className="size-3.5" />
          </a>
        </div>
        <Badge label={siteState} variant="warning" dot />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="overview-heading">{plannedTitle}</h2>
        <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
          {planned.map((p) => (
            <article key={p.title} className="flex flex-col gap-3 rounded-2xl border p-5" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
              <div className="flex items-center justify-between">
                <span className="flex size-10 items-center justify-center rounded-xl" style={{ background: "var(--secondary)", color: "var(--primary)" }}><p.icon className="size-5" /></span>
                <Badge label={p.phase} variant="neutral" />
              </div>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{p.title}</h3>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55, color: "var(--muted-foreground)" }}>{p.text}</p>
            </article>
          ))}
        </div>
      </section>
      {children}
    </div>
  );
}
