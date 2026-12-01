import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CalendarDays, Check, MapPin, MessageCircle } from "lucide-react";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@lalibela/site-config";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { TourCard } from "@/components/cards";
import { JsonLd } from "@/components/json-ld";
import { Markdown } from "@/components/markdown";
import { Picture } from "@/components/picture";
import { festival as loadFestival, isMoved, movedPath, settings } from "@/lib/data";
import { origin, pageMetadata } from "@/lib/seo";
import { whatsappHref } from "@/lib/whatsapp";

type Props = { params: Promise<{ locale: string; slug: string }> };

async function load(locale: Locale, slug: string) {
  const result = await loadFestival(locale, slug);
  if (result.status === 404 || !result.data) notFound();
  if (isMoved(result.data)) permanentRedirect(movedPath(result.data.moved));
  return result.data;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale: Locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const x = await load(locale, slug);
  return pageMetadata({ locale, title: x.seo.title, description: x.seo.description, image: x.cover,
    paths: Object.fromEntries(Object.entries(x.alternates).map(([l, s]) => [l, `/festivals/${s}`])) });
}

export default async function FestivalPage({ params }: Props) {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("festivals");
  const [x, s] = await Promise.all([load(locale, slug), settings(locale)]);
  const date = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "long", year: "numeric" });
  const ask = whatsappHref(t("whatsappMessage", { festival: x.name }), s.data?.whatsApp);
  return (
    <>
      <section className="lw-detail-hero">
        <Picture image={x.cover} locale={locale} sizes="100vw" priority className="lw-fill" />
        <span className="lw-home-hero-shade" aria-hidden="true" />
        <div className="lw-container lw-detail-hero-inner">
          <Breadcrumbs origin={origin()} items={[{ label: t("home"), href: `/${locale}` }, { label: t("title"), href: `/${locale}/festivals` }, { label: x.name, href: `/${locale}/festivals/${x.slug}` }]} />
          <div className="lw-chips-row">{x.destinations.map((d) => <Link key={d.slug} href={`/${locale}/destinations/${d.slug}`} className="lw-chip lw-chip-light"><MapPin size={14} aria-hidden="true" />{d.name}</Link>)}</div>
          <h1>{x.name}</h1>
          {x.summary ? <p className="lw-hero-lead">{x.summary}</p> : null}
        </div>
      </section>
      <div className="lw-container lw-detail-layout">
        <div className="lw-detail-main">
          {x.dates.length > 0 ? (
            <section aria-labelledby="dates"><h2 id="dates">{t("nextDates")}</h2>
              <ul className="lw-departures">{x.dates.map((d) => (
                <li key={d.start}><span><CalendarDays size={16} aria-hidden="true" /><strong>{date.format(new Date(`${d.start}T00:00:00`))}</strong>{d.end !== d.start ? ` – ${date.format(new Date(`${d.end}T00:00:00`))}` : ""}</span></li>
              ))}</ul>
              <p className="lw-note">{t("datesNote")}</p>
            </section>
          ) : null}
          {x.highlights.length > 0 ? <section aria-labelledby="highlights"><h2 id="highlights">{t("highlights")}</h2><ul className="lw-checklist">{x.highlights.map((h) => <li key={h}><Check size={18} aria-hidden="true" />{h}</li>)}</ul></section> : null}
          {x.body ? <section aria-labelledby="about"><h2 id="about">{t("about", { festival: x.name })}</h2><Markdown text={x.body} className="lw-prose" /></section> : null}
          {x.tours.length > 0 ? (
            <section aria-labelledby="tours"><h2 id="tours">{t("tours", { festival: x.name })}</h2>
              <div className="lw-grid-cards lw-grid-cards-2">{x.tours.map((tour) => <TourCard key={tour.id} tour={tour} locale={locale} />)}</div>
            </section>
          ) : null}
        </div>
        <aside className="lw-book-panel" aria-label={t("plan")}>
          <div className="lw-book-card">
            <h2 className="lw-book-title">{t("planTitle", { festival: x.name })}</h2>
            <p>{t("planText")}</p>
            <a className="lw-cta lw-cta-gold lw-cta-block" href={ask} rel="noopener"><MessageCircle size={18} aria-hidden="true" />{t("askWhatsapp")}</a>
          </div>
        </aside>
      </div>
      {x.dates[0] ? <JsonLd data={{ "@context": "https://schema.org", "@type": "Event", name: x.name, description: x.seo.description ?? x.summary,
        startDate: x.dates[0].start, endDate: x.dates[0].end, eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        location: x.destinations.map((d) => ({ "@type": "Place", name: d.name, address: { "@type": "PostalAddress", addressLocality: d.name, addressCountry: "ET" } })),
        organizer: { "@id": `${origin()}/#organization` }, url: `${origin()}/${locale}/festivals/${x.slug}` }} /> : null}
    </>
  );
}
