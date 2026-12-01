import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@lalibela/site-config";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Markdown } from "@/components/markdown";
import { page as loadPage, pages, settings, type Page } from "@/lib/data";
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
  const [s, list] = await Promise.all([settings(locale), pages(locale)]);
  const keyed = list.data?.items.find((p) => p.key === "contact");
  const text = keyed ? ((await loadPage(locale, keyed.slug)).data as Page | null) : null;
  const x = s.data;
  const message = tour ? t("whatsappTour", { tour: tour.replace(/-/g, " ") }) : t("whatsappMessage");
  const address = x ? [x.street, x.town, x.region, x.country === "ET" ? t("ethiopia") : x.country].filter(Boolean).join(", ") : "";
  const dayName = (d: string) => new Intl.DateTimeFormat(locale, { weekday: "long" }).format(new Date(2026, 0, 5 + DAYS.indexOf(d as (typeof DAYS)[number])));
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
        <div className="lw-container lw-contact-layout">
          <div className="lw-contact-cards">
            <a className="lw-contact-card lw-contact-card-main" href={whatsappHref(message, x?.whatsApp)} rel="noopener">
              <MessageCircle size={28} aria-hidden="true" />
              <span><strong>{t("whatsapp")}</strong><span>{t("whatsappHint")}</span></span>
            </a>
            {x?.phone ? <a className="lw-contact-card" href={`tel:${x.phone}`}><Phone size={22} aria-hidden="true" /><span><strong>{t("phone")}</strong><span>{displayPhone(x.phone)}</span></span></a> : null}
            {x?.email ? <a className="lw-contact-card" href={`mailto:${x.email}`}><Mail size={22} aria-hidden="true" /><span><strong>{t("email")}</strong><span>{x.email}</span></span></a> : null}
            {address ? (
              <a className="lw-contact-card" href={x?.latitude != null ? `https://www.openstreetmap.org/?mlat=${x.latitude}&mlon=${x.longitude}#map=14/${x.latitude}/${x.longitude}` : undefined} rel="noopener">
                <MapPin size={22} aria-hidden="true" /><span><strong>{t("address")}</strong><span>{address}</span></span>
              </a>
            ) : null}
          </div>
          <div className="lw-contact-side">
            {x && Object.keys(x.openingHours).length > 0 ? (
              <section className="lw-hours" aria-labelledby="hours">
                <h2 id="hours"><Clock size={18} aria-hidden="true" />{t("hours")}</h2>
                <dl>{DAYS.map((d) => <div key={d}><dt>{dayName(d)}</dt><dd>{x.openingHours[d] ? `${x.openingHours[d].opens} – ${x.openingHours[d].closes}` : t("closed")}</dd></div>)}</dl>
                {x.hoursNote ? <p className="lw-note">{x.hoursNote}</p> : null}
                <p className="lw-note">{t("timezone")}</p>
              </section>
            ) : null}
            {text?.body ? <Markdown text={text.body} className="lw-prose" /> : <p className="lw-note">{t("enquiryNote")}</p>}
          </div>
        </div>
      </section>
    </>
  );
}
