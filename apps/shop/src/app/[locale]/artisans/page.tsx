import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, HandHeart } from "lucide-react";
import { isLocale, LOCALES, type Locale } from "@lalibela/site-config";
import { artisans } from "@/lib/data";
import { origin, pageMetadata } from "@/lib/seo";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Picture } from "@/components/picture";

type Props = { params: Promise<{ locale: string }> };
const lang = (raw: string): Locale => (isLocale(raw) ? raw : "en");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = lang((await params).locale);
  const t = await getTranslations({ locale, namespace: "artisans" });
  return pageMetadata({ locale, title: t("title"), description: t("lead"), paths: Object.fromEntries(LOCALES.map((l) => [l, "/artisans"])) });
}

/** The people who make the pieces, in their own words where we have them. */
export default async function Artisans({ params }: Props) {
  const locale = lang((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations("artisans");
  const list = (await artisans(locale)).data ?? [];
  const home = `/${locale}`;
  return (
    <>
      <header className="lw-page-head">
        <div className="lw-container">
          <Breadcrumbs items={[{ label: t("home"), href: home }, { label: t("title"), href: `${home}/artisans` }]} origin={origin()} />
          <h1>{t("title")}</h1>
          <p>{t("lead")}</p>
        </div>
      </header>
      <div className="lw-container lw-band-tight">
        {list.length > 0 ? (
          <ul className="lw-artisan-list">
            {list.map((a) => (
              <li key={a.name} className="lw-artisan">
                <Picture image={a.photo} locale={locale} sizes="120px" className="lw-artisan-photo" />
                <div>
                  <h2>{a.name}</h2>
                  {a.place ? <p className="lw-artisan-place">{a.place}</p> : null}
                  {a.story ? <p className="lw-artisan-story">{a.story}</p> : null}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="lw-empty lw-empty-wide">
            <HandHeart size={30} aria-hidden="true" />
            <h2>{t("emptyTitle")}</h2>
            <p>{t("empty")}</p>
            <Link href={`${home}/products`} className="lw-cta lw-cta-brown">{t("seePieces")} <ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
        )}
        {list.length > 0 ? <p className="lw-band-tight"><Link href={`${home}/products`} className="lw-link-arrow">{t("seePieces")} <ArrowRight size={16} aria-hidden="true" /></Link></p> : null}
      </div>
    </>
  );
}
