import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CalendarHeart, Check, Landmark, MapPin, MessageCircle } from "lucide-react";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@lalibela/site-config";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { TourCard } from "@/components/cards";
import { JsonLd } from "@/components/json-ld";
import { Markdown } from "@/components/markdown";
import { Picture } from "@/components/picture";
import { destination as loadDestination, isMoved, movedPath, settings } from "@/lib/data";
import { origin, pageMetadata } from "@/lib/seo";
import { whatsappHref } from "@/lib/whatsapp";
import { RouteMap } from "@/components/route-map";

type Props = { params: Promise<{ locale: string; slug: string }> };

async function load(locale: Locale, slug: string) {
  const result = await loadDestination(locale, slug);
  if (result.status === 404 || !result.data) notFound();
  if (isMoved(result.data)) permanentRedirect(movedPath(result.data.moved));
  return result.data;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale: Locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const x = await load(locale, slug);
  return pageMetadata({ locale, title: x.seo.title, description: x.seo.description, image: x.cover,
    paths: Object.fromEntries(Object.entries(x.alternates).map(([l, s]) => [l, `/destinations/${s}`])) });
}

export default async function DestinationPage({ params }: Props) {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("destinations");
  const [x, s] = await Promise.all([load(locale, slug), settings(locale)]);
  const month = (m: number) => new Intl.DateTimeFormat(locale, { month: "long" }).format(new Date(2026, m - 1, 1));
  const ask = whatsappHref(t("whatsappMessage", { place: x.name }), s.data?.whatsApp);
  return (
    <>
      <section className="lw-detail-hero">
        <Picture image={x.cover} locale={locale} sizes="100vw" priority className="lw-fill" />
        <span className="lw-home-hero-shade" aria-hidden="true" />
        <div className="lw-container lw-detail-hero-inner">
          <Breadcrumbs origin={origin()} items={[{ label: t("home"), href: `/${locale}` }, { label: t("title"), href: `/${locale}/destinations` }, { label: x.name, href: `/${locale}/destinations/${x.slug}` }]} />
          {x.region ? <div className="lw-chips-row"><span className="lw-chip lw-chip-light"><MapPin size={14} aria-hidden="true" />{x.region}, {t("ethiopia")}</span></div> : null}
          <h1>{x.name}</h1>
          {x.summary ? <p className="lw-hero-lead">{x.summary}</p> : null}
        </div>
      </section>
      <div className="lw-container lw-detail-layout">
        <div className="lw-detail-main">
          {x.bestMonths.length > 0 ? (
            <dl className="lw-facts"><div><dt><CalendarHeart size={16} aria-hidden="true" />{t("bestTime")}</dt><dd>{x.bestMonths.length >= 12 ? t("allYear") : `${month(x.bestMonths[0]!)} – ${month(x.bestMonths[x.bestMonths.length - 1]!)}`}</dd></div></dl>
          ) : null}
          {x.highlights.length > 0 ? <section aria-labelledby="highlights"><h2 id="highlights">{t("highlights")}</h2><ul className="lw-checklist">{x.highlights.map((h) => <li key={h}><Check size={18} aria-hidden="true" />{h}</li>)}</ul></section> : null}
          {x.body ? <section aria-labelledby="about"><h2 id="about">{t("about", { place: x.name })}</h2><Markdown text={x.body} className="lw-prose" /></section> : null}
          {x.latitude != null ? (
            <section aria-labelledby="where"><h2 id="where">{t("where")}</h2>
              <RouteMap stops={[{ type: "destination", slug: x.slug, name: x.name, latitude: x.latitude, longitude: x.longitude }]} title={t("where")} addisLabel={t("addis")} />
            </section>
          ) : null}
          {x.attractions.length > 0 ? (
            <section aria-labelledby="sights"><h2 id="sights">{t("sights")}</h2>
              <ul className="lw-sights">{x.attractions.map((a) => (
                <li key={a.name}>
                  {a.image ? <Picture image={a.image} locale={locale} sizes="160px" className="lw-sight-media" /> : <span className="lw-sight-media lw-sight-icon"><Landmark size={22} aria-hidden="true" /></span>}
                  <div><h3>{a.name}{a.unesco ? <span className="lw-chip">{t("unesco")}</span> : null}</h3>{a.description ? <p>{a.description}</p> : null}</div>
                </li>
              ))}</ul>
            </section>
          ) : null}
          {x.tours.length > 0 ? (
            <section aria-labelledby="tours"><h2 id="tours">{t("tours", { place: x.name })}</h2>
              <div className="lw-grid-cards lw-grid-cards-2">{x.tours.map((tour) => <TourCard key={tour.id} tour={tour} locale={locale} />)}</div>
            </section>
          ) : null}
          {x.gallery.length > 0 ? (
            <section aria-labelledby="gallery"><h2 id="gallery">{t("gallery")}</h2>
              <div className="lw-gallery">{x.gallery.slice(0, 9).map((g) => <Picture key={g.id} image={g} locale={locale} sizes="(max-width: 640px) 50vw, 300px" className="lw-gallery-item" />)}</div>
            </section>
          ) : null}
        </div>
        <aside className="lw-book-panel" aria-label={t("plan")}>
          <div className="lw-book-card">
            <h2 className="lw-book-title">{t("planTitle", { place: x.name })}</h2>
            <p>{t("planText")}</p>
            <a className="lw-cta lw-cta-gold lw-cta-block" href={ask} rel="noopener"><MessageCircle size={18} aria-hidden="true" />{t("askWhatsapp")}</a>
            <Link className="lw-cta lw-cta-line lw-cta-block" href={`/${locale}/tours?destination=${x.slug}`}>{t("seeTours")}</Link>
          </div>
        </aside>
      </div>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "TouristDestination", name: x.name, description: x.seo.description ?? x.summary,
        url: `${origin()}/${locale}/destinations/${x.slug}`, geo: x.latitude != null ? { "@type": "GeoCoordinates", latitude: x.latitude, longitude: x.longitude } : undefined,
        includesAttraction: x.attractions.map((a) => ({ "@type": "TouristAttraction", name: a.name, description: a.description ?? undefined })) }} />
    </>
  );
}
