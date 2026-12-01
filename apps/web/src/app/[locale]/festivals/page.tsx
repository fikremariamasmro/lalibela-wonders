import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CalendarDays } from "lucide-react";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@lalibela/site-config";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Picture } from "@/components/picture";
import { festivals } from "@/lib/data";
import { origin, pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const t = await getTranslations({ locale, namespace: "festivals" });
  return pageMetadata({ locale, title: t("title"), description: t("lead"), paths: { en: "/festivals", de: "/festivals", fr: "/festivals" } });
}

export default async function FestivalsPage({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("festivals");
  const list = (await festivals(locale)).data ?? [];
  const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" });
  return (
    <>
      <section className="lw-page-head">
        <div className="lw-container">
          <Breadcrumbs origin={origin()} items={[{ label: t("home"), href: `/${locale}` }, { label: t("title"), href: `/${locale}/festivals` }]} />
          <h1>{t("title")}</h1>
          <p>{t("lead")}</p>
        </div>
      </section>
      <section className="lw-band lw-band-tight">
        <div className="lw-container">
          {list.length > 0 ? (
            <div className="lw-grid-cards">{list.map((f) => (
              <Link key={f.id} href={`/${locale}/festivals/${f.slug}`} className="lw-festival-card">
                <Picture image={f.cover} locale={locale} sizes="(max-width: 640px) 100vw, 400px" className="lw-festival-card-media" />
                <span className="lw-festival-card-body">
                  {f.dates[0] ? <span className="lw-chip"><CalendarDays size={14} aria-hidden="true" />{date.format(new Date(`${f.dates[0].start}T00:00:00`))}</span> : null}
                  <span className="lw-tour-card-title">{f.name}</span>
                  {f.summary ? <span className="lw-tour-card-summary">{f.summary}</span> : null}
                </span>
              </Link>
            ))}</div>
          ) : <div className="lw-empty"><p>{t("empty")}</p></div>}
        </div>
      </section>
    </>
  );
}
