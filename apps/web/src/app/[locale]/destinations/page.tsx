import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@lalibela/site-config";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { DestinationCard } from "@/components/cards";
import { destinations } from "@/lib/data";
import { origin, pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const t = await getTranslations({ locale, namespace: "destinations" });
  return pageMetadata({ locale, title: t("title"), description: t("lead"), paths: { en: "/destinations", de: "/destinations", fr: "/destinations" } });
}

export default async function DestinationsPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("destinations");
  const list = (await destinations(locale)).data ?? [];
  return (
    <>
      <section className="lw-page-head">
        <div className="lw-container">
          <Breadcrumbs origin={origin()} items={[{ label: t("home"), href: `/${locale}` }, { label: t("title"), href: `/${locale}/destinations` }]} />
          <h1>{t("title")}</h1>
          <p>{t("lead")}</p>
        </div>
      </section>
      <section className="lw-band lw-band-tight">
        <div className="lw-container">
          {list.length > 0 ? <div className="lw-grid-dest">{list.map((d) => <DestinationCard key={d.id} destination={d} locale={locale} />)}</div> : <div className="lw-empty"><p>{t("empty")}</p></div>}
        </div>
      </section>
    </>
  );
}
