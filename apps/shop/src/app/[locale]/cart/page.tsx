import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { isLocale, type Locale } from "@lalibela/site-config";
import { pageMetadata } from "@/lib/seo";
import { CartView } from "@/components/cart-view";

type Props = { params: Promise<{ locale: string }> };
const lang = (raw: string): Locale => (isLocale(raw) ? raw : "en");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = lang((await params).locale);
  const t = await getTranslations({ locale, namespace: "cart" });
  return pageMetadata({ locale, title: t("title"), paths: { [locale]: "/cart" }, index: false });
}

/** The cart, kept in this browser. */
export default async function CartPage({ params }: Props) {
  const locale = lang((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations("cart");
  return (
    <>
      <header className="lw-page-head"><div className="lw-container"><h1>{t("title")}</h1><p>{t("lead")}</p></div></header>
      <div className="lw-container lw-band-tight"><CartView locale={locale} /></div>
    </>
  );
}
