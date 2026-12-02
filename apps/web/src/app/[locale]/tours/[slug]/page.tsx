import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CalendarDays, Check, Clock, MapPin, MessageCircle, Moon, Mountain, Users, Utensils, X } from "lucide-react";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@lalibela/site-config";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { EnquiryForm } from "@/components/enquiry-form";
import { JsonLd } from "@/components/json-ld";
import { Markdown } from "@/components/markdown";
import { Picture } from "@/components/picture";
import { Price } from "@/components/price";
import { RouteMap } from "@/components/route-map";
import { Reviews } from "@/components/reviews";
import { Amount, CurrencyNote } from "@/components/currency";
import { isMoved, movedPath, reviews, settings, tour as loadTour } from "@/lib/data";
import { origin, pageMetadata } from "@/lib/seo";
import { whatsappHref } from "@/lib/whatsapp";

type Props = { params: Promise<{ locale: string; slug: string }> };

async function load(locale: Locale, slug: string) {
  const result = await loadTour(locale, slug);
  if (result.status === 404 || !result.data) notFound();
  // A former address, another language's, or an archived tour: send on to where it lives now.
  if (isMoved(result.data)) permanentRedirect(movedPath(result.data.moved));
  return result.data;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale: Locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const x = await load(locale, slug);
  return pageMetadata({ locale, title: x.seo.title, description: x.seo.description, image: x.cover,
    paths: Object.fromEntries(Object.entries(x.alternates).map(([l, s]) => [l, `/tours/${s}`])) });
}

export default async function TourPage({ params }: Props) {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("tours");
  const [x, s] = await Promise.all([load(locale, slug), settings(locale)]);
  // The route: where the trip starts, sleeps and ends; the tour's places when the nights aren't set.
  const nights = [x.start, ...x.itinerary.map((d) => d.overnight), x.end].filter((r): r is NonNullable<typeof r> => Boolean(r));
  const stops = nights.length > 0 ? nights : x.destinations;
  const guests = (await reviews(locale, x.alternates.en ?? x.slug, 6)).data;
  const ask = whatsappHref(t("whatsappMessage", { title: x.title }), s.data?.whatsApp);
  const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });
  const facts = [
    { icon: Clock, label: t("duration"), value: t("daysNights", { days: x.days, nights: x.nights }) },
    { icon: Mountain, label: t("difficultyLabel"), value: t(`difficulty.${x.difficulty}`) },
    { icon: Users, label: t("groupSize"), value: t("groupRange", { min: x.minTravellers, max: x.maxTravellers }) },
    { icon: MapPin, label: t("startEnd"), value: x.start ? (x.end && x.end.slug !== x.start.slug ? `${x.start.name} → ${x.end.name}` : x.start.name) : "—" },
  ];

  return (
    <>
      <section className="lw-detail-hero">
        <Picture image={x.cover} locale={locale} sizes="100vw" priority className="lw-fill" />
        <span className="lw-home-hero-shade" aria-hidden="true" />
        <div className="lw-container lw-detail-hero-inner">
          <Breadcrumbs origin={origin()} items={[{ label: t("home"), href: `/${locale}` }, { label: t("title"), href: `/${locale}/tours` }, { label: x.title, href: `/${locale}/tours/${x.slug}` }]} />
          <div className="lw-chips-row">
            {x.destinations.map((d) => <Link key={d.slug} href={`/${locale}/destinations/${d.slug}`} className="lw-chip lw-chip-light"><MapPin size={14} aria-hidden="true" />{d.name}</Link>)}
            {x.themes.slice(0, 3).map((th) => <span key={th} className="lw-chip lw-chip-light">{t(`themes.${th}`)}</span>)}
          </div>
          <h1>{x.title}</h1>
          {x.summary ? <p className="lw-hero-lead">{x.summary}</p> : null}
        </div>
      </section>

      <div className="lw-container lw-detail-layout">
        <div className="lw-detail-main">
          <dl className="lw-facts">{facts.map((f) => <div key={f.label}><dt><f.icon size={16} aria-hidden="true" />{f.label}</dt><dd>{f.value}</dd></div>)}</dl>

          {x.highlights.length > 0 ? (
            <section aria-labelledby="highlights"><h2 id="highlights">{t("highlights")}</h2>
              <ul className="lw-checklist">{x.highlights.map((h) => <li key={h}><Check size={18} aria-hidden="true" />{h}</li>)}</ul>
            </section>
          ) : null}

          {x.body ? <section aria-labelledby="overview"><h2 id="overview">{t("overview")}</h2><Markdown text={x.body} className="lw-prose" /></section> : null}

          {stops.some((r) => r.latitude != null) ? (
            <section aria-labelledby="route"><h2 id="route">{t("route")}</h2><RouteMap stops={stops} title={t("route")} addisLabel={t("addis")} /></section>
          ) : null}

          {x.itinerary.length > 0 ? (
            <section aria-labelledby="itinerary"><h2 id="itinerary">{t("itinerary")}</h2>
              <ol className="lw-timeline">
                {x.itinerary.map((d) => (
                  <li key={d.dayNumber}>
                    <span className="lw-timeline-day">{t("day", { number: d.dayNumber })}</span>
                    <div className="lw-timeline-body">
                      <h3>{d.title ?? t("day", { number: d.dayNumber })}</h3>
                      {d.description ? <p>{d.description}</p> : null}
                      <p className="lw-timeline-meta">
                        {d.overnight ? <span><Moon size={14} aria-hidden="true" />{t("overnight", { place: d.overnight.name })}</span> : null}
                        {d.meals.length > 0 ? <span><Utensils size={14} aria-hidden="true" />{d.meals.map((m) => t(`meals.${m}`)).join(", ")}</span> : null}
                      </p>
                      {d.attractions.length > 0 ? <p className="lw-timeline-meta"><MapPin size={14} aria-hidden="true" />{d.attractions.map((a) => a.name).join(" · ")}</p> : null}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {x.includes.length + x.excludes.length > 0 ? (
            <section aria-labelledby="included" className="lw-two-cols"><h2 id="included" className="sr-only">{t("included")}</h2>
              {x.includes.length > 0 ? <div><h3>{t("included")}</h3><ul className="lw-checklist">{x.includes.map((i) => <li key={i}><Check size={18} aria-hidden="true" />{i}</li>)}</ul></div> : null}
              {x.excludes.length > 0 ? <div><h3>{t("excluded")}</h3><ul className="lw-checklist lw-checklist-no">{x.excludes.map((i) => <li key={i}><X size={18} aria-hidden="true" />{i}</li>)}</ul></div> : null}
            </section>
          ) : null}

          {x.prices.tiers.length > 0 ? (
            <section aria-labelledby="prices"><h2 id="prices">{t("prices")}</h2>
              <table className="lw-price-table">
                <thead><tr><th scope="col">{t("groupOf")}</th><th scope="col">{t("perPersonHeader")}</th></tr></thead>
                <tbody>{x.prices.tiers.map((tier) => (
                  <tr key={tier.minTravellers}><td>{tier.maxTravellers === null ? t("orMore", { n: tier.minTravellers }) : tier.maxTravellers === tier.minTravellers ? t("travellers", { n: tier.minTravellers }) : t("range", { min: tier.minTravellers, max: tier.maxTravellers })}</td><td><Amount cents={tier.priceCents} /></td></tr>
                ))}</tbody>
              </table>
              {x.prices.singleSupplementCents ? <p className="lw-note">{t("supplementLabel")} <Amount cents={x.prices.singleSupplementCents} /></p> : null}
              <CurrencyNote />
            </section>
          ) : null}

          {x.departures.length > 0 ? (
            <section aria-labelledby="dates"><h2 id="dates">{t("dates")}</h2>
              <ul className="lw-departures">{x.departures.map((d) => (
                <li key={d.id}>
                  <span><CalendarDays size={16} aria-hidden="true" /><strong>{date.format(new Date(`${d.startDate}T00:00:00`))}</strong> – {date.format(new Date(`${d.endDate}T00:00:00`))}</span>
                  {d.festival ? <Link href={`/${locale}/festivals/${d.festival.slug}`} className="lw-chip">{d.festival.name}</Link> : null}
                  <span><Amount cents={d.priceCents} /></span>
                  <span className={d.full ? "lw-seats lw-seats-full" : "lw-seats"}>{d.full ? t("full") : t("seatsLeft", { n: d.freeSeats })}</span>
                </li>
              ))}</ul>
            </section>
          ) : null}

          <Reviews list={guests} locale={locale} title={t("reviewsTitle")} />

          {x.faqs.length > 0 ? (
            <section aria-labelledby="faq"><h2 id="faq">{t("faq")}</h2>
              <div className="lw-faq">{x.faqs.map((f) => <details key={f.question}><summary>{f.question}</summary><p>{f.answer}</p></details>)}</div>
            </section>
          ) : null}

          {x.gallery.length > 0 ? (
            <section aria-labelledby="gallery"><h2 id="gallery">{t("gallery")}</h2>
              <div className="lw-gallery">{x.gallery.slice(0, 9).map((g) => <Picture key={g.id} image={g} locale={locale} sizes="(max-width: 640px) 50vw, 300px" className="lw-gallery-item" />)}</div>
            </section>
          ) : null}

          <section id="enquire" className="lw-enquiry-section" aria-labelledby="enquire-title">
            <h2 id="enquire-title">{t("enquireTitle")}</h2>
            <p className="lw-section-lead">{t("enquireLead")}</p>
            <EnquiryForm locale={locale} tourSlug={x.slug} tourTitle={x.title} whatsapp={ask} />
          </section>
        </div>

        <aside className="lw-book-panel" aria-label={t("book")}>
          <div className="lw-book-card">
            <Price from={x.prices.from} onRequest={x.prices.onRequest} locale={locale} large />
            <p>{x.prices.onRequest ? t("onRequestText") : t("priceText")}</p>
            <a className="lw-cta lw-cta-gold lw-cta-block" href={ask} rel="noopener"><MessageCircle size={18} aria-hidden="true" />{t("askWhatsapp")}</a>
            <a className="lw-cta lw-cta-line lw-cta-block" href="#enquire">{t("enquire")}</a>
            <ul className="lw-book-points">
              <li><Check size={16} aria-hidden="true" />{t("point1")}</li>
              <li><Check size={16} aria-hidden="true" />{t("point2")}</li>
              <li><Check size={16} aria-hidden="true" />{t("point3")}</li>
            </ul>
          </div>
        </aside>
      </div>
      <a className="lw-mobile-book" href={ask} rel="noopener"><MessageCircle size={18} aria-hidden="true" />{t("askWhatsapp")}</a>

      <JsonLd data={{
        "@context": "https://schema.org", "@type": ["TouristTrip", "Product"], name: x.title, description: x.seo.description ?? x.summary,
        url: `${origin()}/${locale}/tours/${x.slug}`, image: x.cover?.sources.filter((src) => src.format === "jpeg").map((src) => src.url).slice(-1),
        touristType: x.themes, inLanguage: locale,
        itinerary: { "@type": "ItemList", itemListElement: x.itinerary.map((d) => ({ "@type": "ListItem", position: d.dayNumber, name: d.title, description: d.description })) },
        provider: { "@id": `${origin()}/#organization` },
        offers: x.prices.from ? { "@type": "AggregateOffer", priceCurrency: "USD", lowPrice: x.prices.from.priceCents / 100, offerCount: x.prices.tiers.length, availability: "https://schema.org/InStock" } : undefined,
      }} />
      {x.faqs.length > 0 ? <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: x.faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })) }} /> : null}
    </>
  );
}
