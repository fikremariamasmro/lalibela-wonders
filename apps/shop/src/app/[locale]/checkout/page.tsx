import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { isLocale, type Locale } from "@lalibela/site-config";
import { pageMetadata } from "@/lib/seo";
import { Checkout } from "@/components/checkout";

type Props = { params: Promise<{ locale: string }> };
const lang = (raw: string): Locale => (isLocale(raw) ? raw : "en");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = lang((await params).locale);
  const t = await getTranslations({ locale, namespace: "checkout" });
  return pageMetadata({ locale, title: t("title"), paths: { [locale]: "/checkout" }, index: false });
}

/** Guest checkout: no account, payment instructions by email. */
export default async function CheckoutPage({ params }: Props) {
  const locale = lang((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations("checkout");
  return (
    <>
      <header className="lw-co-head">
        <div className="lw-container lw-co-head-inner">
          <div>
            <h1>{t("title")}</h1>
            <p>{t("lead")}</p>
          </div>
          <ol className="lw-co-progress" aria-label={t("progress")}>
            <li className="is-done"><Link href={`/${locale}/cart`}><span aria-hidden="true"><Check size={14} /></span>{t("stepCart")}</Link></li>
            <li aria-current="step"><span aria-hidden="true">2</span>{t("stepDetails")}</li>
            <li><span aria-hidden="true">3</span>{t("stepPay")}</li>
          </ol>
        </div>
      </header>
      <div className="lw-container lw-band-tight"><Checkout locale={locale} /></div>
    </>
  );
}
