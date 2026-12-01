import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@lalibela/site-config";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { TripBuilder } from "@/components/trip-builder";
import { destinations, settings } from "@/lib/data";
import { origin, pageMetadata } from "@/lib/seo";
import { whatsappHref } from "@/lib/whatsapp";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const t = await getTranslations({ locale, namespace: "builder" });
  return pageMetadata({ locale, title: t("metaTitle"), description: t("lead"), paths: { en: "/plan", de: "/plan", fr: "/plan" } });
}

/** Plan a custom trip: places, dates and length, style and budget, then how to reach you. */
export default async function PlanPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("builder");
  const tc = await getTranslations("contact");
  const [list, s] = await Promise.all([destinations(locale), settings(locale)]);
  const places = (list.data ?? []).map((d) => ({ id: d.id, name: d.name, region: d.region, cover: d.cover }));
  return (
    <>
      <section className="lw-page-head">
        <div className="lw-container">
          <Breadcrumbs origin={origin()} items={[{ label: tc("home"), href: `/${locale}` }, { label: t("title"), href: `/${locale}/plan` }]} />
          <h1>{t("title")}</h1>
          <p>{t("lead")}</p>
        </div>
      </section>
      <section className="lw-band lw-band-tight">
        <div className="lw-container">
          <TripBuilder locale={locale} places={places} whatsapp={whatsappHref(tc("whatsappMessage"), s.data?.whatsApp)} />
        </div>
      </section>
    </>
  );
}
