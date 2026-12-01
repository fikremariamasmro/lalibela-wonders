import { getTranslations } from "next-intl/server";
import { ExternalLink } from "lucide-react";
import { Badge, StatCard } from "@lalibela/ui";
import { PLANNED, type ModuleDef } from "./navigation";

/**
 * The overview tab of a module whose screens are still to come (Shop: Phase 2, News & Stories: Phase 3): its figures
 * (none yet), its public site, and each planned screen with its phase, so the structure is there from the start.
 */
export async function ModuleOverview({ module, site }: { module: Exclude<ModuleDef["key"], "travel">; site: string }) {
  const t = await getTranslations("workspace");
  const card = { background: "var(--card)", borderColor: "var(--border)" } as const;
  const planned = PLANNED[module];
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
        {planned.slice(0, 4).map((p, i) => (
          <StatCard key={p.key} label={t(`${module}.${p.key}`)} value="—" sublabel={t("phase", { n: p.phase })}
            color={(["blue", "green", "amber", "violet"] as const)[i]} icon={<p.icon className="size-5" />} />
        ))}
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="flex flex-col gap-1 rounded-2xl border p-5" style={card}>
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{t("planned")}</h2>
          <p style={{ margin: "0 0 8px", fontSize: 12.5, color: "var(--muted-foreground)" }}>{t(`${module}.description`)}</p>
          <ul className="flex flex-col" style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {planned.map((p, i) => (
              <li key={p.key} className="flex items-start gap-3 py-3" style={{ borderTop: i ? "1px solid var(--border)" : undefined }}>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg" style={{ background: "var(--secondary)", color: "var(--primary)" }}><p.icon className="size-4" aria-hidden /></span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <strong style={{ fontSize: 13.5 }}>{t(`${module}.${p.key}`)}</strong>
                  <span style={{ fontSize: 12.5, color: "var(--muted-foreground)", lineHeight: 1.5 }}>{t(`${module}.${p.key}Text`)}</span>
                </span>
                <Badge label={t("phase", { n: p.phase })} variant="neutral" />
              </li>
            ))}
          </ul>
        </section>
        <section className="flex flex-col gap-3 rounded-2xl border p-5" style={card}>
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{t("site")}</h2>
          <a href={site} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:underline" style={{ fontSize: 14, fontWeight: 700, color: "var(--primary)" }}>
            {site.replace(/^https?:\/\//, "")}<ExternalLink className="size-3.5" aria-hidden />
          </a>
          <Badge label={t("siteSoon")} variant="warning" dot />
          <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted-foreground)", lineHeight: 1.5 }}>{t("siteHint")}</p>
        </section>
      </div>
    </div>
  );
}
