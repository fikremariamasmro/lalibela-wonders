import type React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SlidersHorizontal, X } from "lucide-react";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@lalibela/site-config";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { TourCard } from "@/components/cards";
import { tours } from "@/lib/data";
import { origin, pageMetadata } from "@/lib/seo";
import { Amount } from "@/components/currency";

/** Rendered per request: what it shows depends on the address's query (filters, the tour asked about). */
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
/** Budget per person in US dollars (the API filters on the lowest price). */
const BUDGETS = ["1000", "2000", "3000", "5000"] as const;
const LENGTHS = ["1-3", "4-7", "8-14", "15-30"] as const;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const t = await getTranslations({ locale, namespace: "tours" });
  const filtered = Object.keys(await searchParams).length > 0;
  return { ...pageMetadata({ locale, title: t("title"), description: t("lead"), paths: { en: "/tours", de: "/tours", fr: "/tours" } }),
    // A filter combination isn't a page of its own for search engines (docs/standards/seo-and-ai.md#index-control).
    ...(filtered ? { robots: { index: false, follow: true } } : {}) };
}

/** Every published tour, filtered by place, theme, length and month. Filters are links, so they work without JavaScript. */
export default async function ToursPage({ params, searchParams }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("tours");
  const query = await searchParams;
  const one = (k: string) => (typeof query[k] === "string" ? (query[k] as string).slice(0, 60) : undefined);
  const filters = { destination: one("destination"), theme: one("theme"), days: LENGTHS.includes(one("days") as (typeof LENGTHS)[number]) ? one("days") : undefined, month: one("month"),
    maxPrice: BUDGETS.includes(one("maxPrice") as (typeof BUDGETS)[number]) ? one("maxPrice") : undefined };
  const result = await tours(locale, filters);
  const search = one("q")?.toLowerCase();
  const items = (result.data?.items ?? []).filter((x) => !search || `${x.title} ${x.summary ?? ""}`.toLowerCase().includes(search));
  const facets = result.data?.facets;
  const href = (k: string, v: string | undefined) => {
    const next = new URLSearchParams(Object.entries({ ...filters, q: one("q") }).filter(([, val]) => val) as [string, string][]);
    if (v === undefined || next.get(k) === v) next.delete(k); else next.set(k, v);
    return `/${locale}/tours${next.size ? `?${next}` : ""}`;
  };
  const months = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(locale, { month: "short" }).format(new Date(2026, i, 1)));
  const active = Object.values(filters).some(Boolean) || Boolean(search);
  const chip = (k: string, v: string, label: React.ReactNode) => (
    <Link key={v} href={href(k, v)} className="lw-filter-chip" aria-current={(filters as Record<string, string | undefined>)[k] === v ? "true" : undefined}>{label}</Link>
  );

  return (
    <>
      <section className="lw-page-head">
        <div className="lw-container">
          <Breadcrumbs origin={origin()} items={[{ label: t("home"), href: `/${locale}` }, { label: t("title"), href: `/${locale}/tours` }]} />
          <h1>{t("title")}</h1>
          <p>{t("lead")}</p>
        </div>
      </section>
      <section className="lw-band lw-band-tight">
        <div className="lw-container lw-list-layout">
          <aside className="lw-filters-panel" aria-label={t("filters")}>
            <h2><SlidersHorizontal size={16} aria-hidden="true" />{t("filters")}</h2>
            {facets && facets.destinations.length > 0 ? (
              <div className="lw-filter-group"><h3>{t("destination")}</h3><div className="lw-filter-chips">{facets.destinations.map((d) => chip("destination", d.key, `${d.name} (${d.count})`))}</div></div>
            ) : null}
            {facets && facets.themes.length > 0 ? (
              <div className="lw-filter-group"><h3>{t("theme")}</h3><div className="lw-filter-chips">{facets.themes.map((x) => chip("theme", x.key, t(`themes.${x.key}`)))}</div></div>
            ) : null}
            <div className="lw-filter-group"><h3>{t("length")}</h3><div className="lw-filter-chips">{LENGTHS.map((l) => chip("days", l, t("lengthRange", { range: l.replace("-", "–") })))}</div></div>
            <div className="lw-filter-group"><h3>{t("budget")}</h3>
              <div className="lw-filter-chips">{BUDGETS.map((b) => chip("maxPrice", b, <span>{t("upTo")}&nbsp;<Amount cents={Number(b) * 100} /></span>))}</div>
              <p className="lw-note">{t("budgetHint")}</p>
            </div>
            <div className="lw-filter-group"><h3>{t("month")}</h3><div className="lw-filter-chips lw-filter-chips-months">{months.map((m, i) => chip("month", String(i + 1), m))}</div></div>
            {active ? <Link href={`/${locale}/tours`} className="lw-link-arrow"><X size={14} aria-hidden="true" />{t("clear")}</Link> : null}
          </aside>
          <div className="flex min-w-0 flex-col gap-5">
            <p className="lw-results" role="status">{t("results", { count: items.length })}</p>
            {items.length > 0 ? (
              <div className="lw-grid-cards lw-grid-cards-2">{items.map((x) => <TourCard key={x.id} tour={x} locale={locale} />)}</div>
            ) : (
              <div className="lw-empty"><p>{t("empty")}</p>{active ? <Link href={`/${locale}/tours`} className="lw-cta lw-cta-brown">{t("clear")}</Link> : null}</div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
