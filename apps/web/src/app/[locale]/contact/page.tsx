import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@lalibela/site-config";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Markdown } from "@/components/markdown";
import { isMoved, page as loadPage, pages, settings, tour as loadTour, type Page } from "@/lib/data";
import { EnquiryForm } from "@/components/enquiry-form";
import { origin, pageMetadata } from "@/lib/seo";
import { displayPhone, whatsappHref } from "@/lib/whatsapp";

/** Rendered per request: what it shows depends on the address's query (filters, the tour asked about). */
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ tour?: string }> };
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const t = await getTranslations({ locale, namespace: "contact" });
  return pageMetadata({ locale, title: t("title"), description: t("lead"), paths: { en: "/contact", de: "/contact", fr: "/contact" } });
}

/** How to reach Dave and the team: WhatsApp first, then phone, email, where and when; the site's contact page text when written. */
export default async function ContactPage({ params, searchParams }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("contact");
  const { tour } = await searchParams;
  const [s, list, asked] = await Promise.all([settings(locale), pages(locale), tour ? loadTour(locale, tour.slice(0, 120)) : null]);
  const askedTour = asked?.data && !isMoved(asked.data) ? asked.data : null;
  const keyed = list.data?.items.find((p) => p.key === "contact");
  const text = keyed ? ((await loadPage(locale, keyed.slug)).data as Page | null) : null;
  const x = s.data;
  const message = askedTour ? t("whatsappTour", { tour: askedTour.title }) : t("whatsappMessage");
  const address = x ? [x.street, x.town, x.region, x.country === "ET" ? t("ethiopia") : x.country].filter(Boolean).join(", ") : "";
  const dayName = (d: string) => new Intl.DateTimeFormat(locale, { weekday: "long" }).format(new Date(2026, 0, 5 + DAYS.indexOf(d as (typeof DAYS)[number])));
  const now = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Addis_Ababa" }).format(new Date());
  const today = DAYS[(new Date(new Date().toLocaleString("en-US", { timeZone: "Africa/Addis_Ababa" })).getDay() + 6) % 7];
  const hours = x && Object.keys(x.openingHours).length > 0 ? x.openingHours : null;
  const mapHref = x?.latitude != null ? `https://www.openstreetmap.org/?mlat=${x.latitude}&mlon=${x.longitude}#map=15/${x.latitude}/${x.longitude}` : null;
  return (
    <>
      <section className="lw-page-head">
        <div className="lw-container">
          <Breadcrumbs origin={origin()} items={[{ label: t("home"), href: `/${locale}` }, { label: t("title"), href: `/${locale}/contact` }]} />
          <h1>{text?.title ?? t("title")}</h1>
          <p>{text?.summary ?? t("lead")}</p>
        </div>
      </section>
      <section className="lw-band lw-band-tight">
        <div className="lw-container lw-contact-grid">
          <div id="enquire" className="lw-contact-main lw-enquiry-section">
            <h2>{t("formTitle")}</h2>
            <p className="lw-section-lead">{t("enquiryNote")}</p>
            <EnquiryForm locale={locale} tourSlug={askedTour?.slug} tourTitle={askedTour?.title} whatsapp={whatsappHref(message, x?.whatsApp)} />
            {text?.body ? <Markdown text={text.body} className="lw-prose lw-contact-prose" /> : null}
          </div>
          <aside className="lw-contact-aside" aria-label={t("otherWays")}>
            <a className="lw-contact-whatsapp" href={whatsappHref(message, x?.whatsApp)} rel="noopener">
              <span className="lw-contact-whatsapp-icon"><MessageCircle size={26} aria-hidden="true" /></span>
              <span><strong>{t("whatsapp")}</strong><span>{t("whatsappHint")}</span></span>
              <ArrowRight size={20} aria-hidden="true" className="lw-contact-arrow" />
            </a>
            <div className="lw-contact-card-list">
              <h2>{t("otherWays")}</h2>
              {x?.phone ? <a className="lw-contact-row" href={`tel:${x.phone}`}><Phone size={20} aria-hidden="true" /><span><small>{t("phone")}</small><strong>{displayPhone(x.phone)}</strong></span></a> : null}
              {x?.email ? <a className="lw-contact-row" href={`mailto:${x.email}`}><Mail size={20} aria-hidden="true" /><span><small>{t("email")}</small><strong>{x.email}</strong></span></a> : null}
              {address ? (
                <a className="lw-contact-row" href={mapHref ?? undefined} rel="noopener" target={mapHref ? "_blank" : undefined}>
                  <MapPin size={20} aria-hidden="true" /><span><small>{t("address")}</small><strong>{address}</strong>{mapHref ? <em>{t("openMap")}</em> : null}</span>
                </a>
              ) : null}
            </div>
            <section className="lw-hours" aria-labelledby="hours">
              <h2 id="hours"><Clock size={18} aria-hidden="true" />{t("hours")}</h2>
              <p className="lw-local-time">{t("localTime", { time: now })}</p>
              {hours ? (
                <dl>{DAYS.map((d) => <div key={d} className={d === today ? "is-today" : undefined}><dt>{dayName(d)}</dt><dd>{hours[d] ? `${hours[d].opens} – ${hours[d].closes}` : t("closed")}</dd></div>)}</dl>
              ) : <p className="lw-note">{t("answerNote")}</p>}
              {x?.hoursNote ? <p className="lw-note">{x.hoursNote}</p> : null}
              <p className="lw-note">{t("timezone")}</p>
            </section>
          </aside>
        </div>
      </section>
    </>
  );
}
