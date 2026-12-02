import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, CalendarDays, Church, Languages, MessageCircle, ShieldCheck, UserRound } from "lucide-react";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@lalibela/site-config";
import { DestinationCard, TourCard } from "@/components/cards";
import { JsonLd } from "@/components/json-ld";
import { Picture } from "@/components/picture";
import { destinations, festivals, reviews, settings, tours } from "@/lib/data";
import { Reviews } from "@/components/reviews";
import { origin, pageMetadata } from "@/lib/seo";
import { whatsappHref } from "@/lib/whatsapp";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({ locale, title: t("title"), description: t("description"), paths: { en: "", de: "", fr: "" } });
}

/** The tours site's home: a photo-led welcome, featured tours, places, why travel with a local guide, festivals, and a way to plan. */
export default async function Home({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const [tourList, places, feasts, s, guests] = await Promise.all([tours(locale), destinations(locale), festivals(locale), settings(locale), reviews(locale, undefined, 6)]);
  const all = tourList.data?.items ?? [];
  const featured = [...all.filter((x) => x.featured), ...all.filter((x) => !x.featured)].slice(0, 6);
  const heroImage = featured[0]?.cover ?? places.data?.[0]?.cover ?? null;
  const upcoming = (feasts.data ?? []).filter((f) => f.dates.length > 0).slice(0, 3);
  const plan = whatsappHref(t("whatsappMessage"), s.data?.whatsApp);
  const dateFormat = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" });

  return (
    <>
      <section className="lw-home-hero">
        <Picture image={heroImage} locale={locale} sizes="100vw" priority className="lw-fill" />
        <span className="lw-home-hero-shade" aria-hidden="true" />
        <div className="lw-container lw-home-hero-inner">
          <span className="lw-hero-eyebrow">{t("eyebrow")}</span>
          <h1>{t.rich("title", { em: (chunks) => <em>{chunks}</em> })}</h1>
          <p className="lw-hero-lead">{t("lead")}</p>
          <div className="lw-hero-actions">
            <Link className="lw-cta lw-cta-gold" href={`/${locale}/tours`}>{t("browseTours")}<ArrowRight size={18} aria-hidden="true" /></Link>
            <a className="lw-cta lw-cta-outline" href={plan} rel="noopener">{t("planWithUs")}</a>
          </div>
          <dl className="lw-hero-facts">
            <div><dt>{t("fact1Label")}</dt><dd>{t("fact1Value")}</dd></div>
            <div><dt>{t("fact2Label")}</dt><dd>{t("fact2Value")}</dd></div>
            <div><dt>{t("fact3Label")}</dt><dd>{t("fact3Value")}</dd></div>
          </dl>
        </div>
      </section>

      {featured.length > 0 ? (
        <section className="lw-band" aria-labelledby="featured-title">
          <div className="lw-container">
            <div className="lw-band-head lw-band-head-row">
              <div><h2 id="featured-title">{t("featuredTitle")}</h2><p>{t("featuredLead")}</p></div>
              <Link className="lw-link-arrow" href={`/${locale}/tours`}>{t("allTours")}<ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
            <div className="lw-grid-cards">{featured.map((x) => <TourCard key={x.id} tour={x} locale={locale} />)}</div>
          </div>
        </section>
      ) : null}

      {(places.data ?? []).length > 0 ? (
        <section className="lw-band lw-band-sand" aria-labelledby="places-title">
          <div className="lw-container">
            <div className="lw-band-head lw-band-head-row">
              <div><h2 id="places-title">{t("placesTitle")}</h2><p>{t("placesLead")}</p></div>
              <Link className="lw-link-arrow" href={`/${locale}/destinations`}>{t("allPlaces")}<ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
            <div className="lw-grid-dest">{(places.data ?? []).slice(0, 6).map((d) => <DestinationCard key={d.id} destination={d} locale={locale} />)}</div>
          </div>
        </section>
      ) : null}

      <section className="lw-band" aria-labelledby="why-title">
        <div className="lw-container">
          <div className="lw-band-head"><h2 id="why-title">{t("whyTitle")}</h2><p>{t("whyLead")}</p></div>
          <div className="lw-cards">
            {[{ icon: UserRound, k: "why1" }, { icon: Church, k: "why2" }, { icon: Languages, k: "why3" }, { icon: ShieldCheck, k: "why4" }].map(({ icon: Icon, k }) => (
              <article key={k} className="lw-card-feature">
                <span className="lw-card-icon"><Icon size={24} aria-hidden="true" /></span>
                <h3>{t(`${k}Title`)}</h3>
                <p>{t(`${k}Text`)}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {upcoming.length > 0 ? (
        <section className="lw-band lw-band-sand" aria-labelledby="festivals-title">
          <div className="lw-container">
            <div className="lw-band-head lw-band-head-row">
              <div><h2 id="festivals-title">{t("festivalsTitle")}</h2><p>{t("festivalsLead")}</p></div>
              <Link className="lw-link-arrow" href={`/${locale}/festivals`}>{t("allFestivals")}<ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
            <div className="lw-grid-cards">
              {upcoming.map((f) => (
                <Link key={f.id} href={`/${locale}/festivals/${f.slug}`} className="lw-festival-card">
                  <Picture image={f.cover} locale={locale} sizes="(max-width: 640px) 100vw, 400px" className="lw-festival-card-media" />
                  <span className="lw-festival-card-body">
                    <span className="lw-chip"><CalendarDays size={14} aria-hidden="true" />{dateFormat.format(new Date(`${f.dates[0]!.start}T00:00:00`))}</span>
                    <span className="lw-tour-card-title">{f.name}</span>
                    {f.summary ? <span className="lw-tour-card-summary">{f.summary}</span> : null}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {guests.data && guests.data.count > 0 ? (
        <div className="lw-band"><div className="lw-container"><Reviews list={guests.data} locale={locale} title={t("reviewsTitle")} showTour /></div></div>
      ) : null}

      <section className="lw-band" aria-labelledby="plan-title">
        <div className="lw-container">
          <div className="lw-strip">
            <div><h2 id="plan-title">{t("stripTitle")}</h2><p>{t("stripText")}</p></div>
            <a className="lw-cta lw-cta-gold" href={plan} rel="noopener"><MessageCircle size={18} aria-hidden="true" />{t("stripCta")}</a>
          </div>
        </div>
      </section>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebSite", name: "Lalibela Wonders Tours", url: `${origin()}/${locale}`, inLanguage: locale,
        potentialAction: { "@type": "SearchAction", target: `${origin()}/${locale}/tours?q={search_term_string}`, "query-input": "required name=search_term_string" } }} />
    </>
  );
}
