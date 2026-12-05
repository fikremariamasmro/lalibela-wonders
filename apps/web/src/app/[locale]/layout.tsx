import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import "@fontsource-variable/playfair-display";
import "@fontsource-variable/open-sans";
import "@fontsource-variable/noto-sans-ethiopic";
import "../globals.css";
import { EnvironmentBadge, SiteFooter, SiteHeader } from "@lalibela/ui";
import { deploymentBadge, indexable } from "@lalibela/web-security";
import { appUrl, DEFAULT_LOCALE, publicChrome, isLocale, LOCALE_TAGS, LOCALES, publicUrl, type Locale } from "@lalibela/site-config";
import { RegisterServiceWorker } from "@/components/register-service-worker";
import { JsonLd } from "@/components/json-ld";
import { pages, rates, settings } from "@/lib/data";
import { CurrencyPicker, CurrencyProvider } from "@/components/currency";
import { organization } from "@/lib/seo";
import { displayPhone, whatsappHref } from "@/lib/whatsapp";

const APP = "web" as const;

// Generated on the first request at run time, then cached until revalidated (ADR 0003): content
// and public URLs are only known in the running deployment, never at build time.
export const dynamicParams = true;
export function generateStaticParams() {
  return [];
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#6B4F3A" };

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Omit<Props, "children">): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const t = await getTranslations({ locale: locale, namespace: "meta" });
  const badge = deploymentBadge();
  return {
    metadataBase: new URL(publicUrl(APP)),
    title: { default: badge ? `[${badge.label}] ${t("title")}` : t("title"), template: `%s | ${t("title")}` },
    description: t("description"),
    robots: indexable() ? { index: true, follow: true } : { index: false, follow: false },
    formatDetection: { telephone: false },
    icons: { icon: [{ url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" }, { url: "/icons/icon.svg", type: "image/svg+xml" }], apple: "/icons/apple-touch-icon.png" },
    alternates: {
      canonical: appUrl(APP, locale),
      languages: { ...Object.fromEntries(LOCALES.map((l) => [LOCALE_TAGS[l].hreflang, appUrl(APP, l)])), "x-default": appUrl(APP, DEFAULT_LOCALE) },
    },
    openGraph: { type: "website", siteName: t("title"), title: t("title"), description: t("description"), url: appUrl(APP, locale), locale: LOCALE_TAGS[locale].og },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("chrome");
  const chrome = publicChrome(APP, locale, t);
  const [settingsResult, pagesResult, ratesResult] = await Promise.all([settings(locale), pages(locale), rates()]);
  const s = settingsResult.data;
  const list = pagesResult.data?.items ?? [];
  const about = list.find((p) => p.key === "about");
  const home = `/${locale}`;
  const links = [
    { href: `${home}/tours`, label: t("tours") },
    { href: `${home}/destinations`, label: t("destinations") },
    { href: `${home}/festivals`, label: t("festivals") },
    ...(about ? [{ href: `${home}/${about.slug}`, label: t("about") }] : []),
    { href: `${home}/contact`, label: t("contactNav") },
  ];
  const whatsapp = whatsappHref(t("whatsappHello"), s?.whatsApp);
  const footerPages = list.filter((p) => p.placement === "footer" || p.kind === "legal");
  const columns = [
    { title: t("explore"), links: links.slice(0, 3).map(({ href, label }) => ({ href, label })) },
    { title: t("company"), links: [...links.slice(3), ...footerPages.map((p) => ({ href: `${home}/${p.slug}`, label: p.title }))] },
    { title: t("contact"), links: [
      { href: whatsapp, label: t("whatsapp") },
      ...(s?.phone ? [{ href: `tel:${s.phone}`, label: displayPhone(s.phone) }] : []),
      ...(s?.email ? [{ href: `mailto:${s.email}`, label: s.email }] : []),
    ] },
    chrome.footer.columns[2]!,
  ];
  return (
    <html lang={locale}>
      <body>
        <EnvironmentBadge badge={deploymentBadge()} />
        <NextIntlClientProvider>
          <CurrencyProvider rates={ratesResult.data?.rates ?? { USD: 1 }} locale={locale}>
            <SiteHeader brandHref={home} brandLabel="Lalibela Wonders" links={links} labels={{ ...chrome.labels, cta: { href: `/${locale}/plan`, label: t("plan") } }}
              languages={chrome.languages} extra={<CurrencyPicker />} />
            <main id="main">{children}</main>
            <SiteFooter columns={columns} note={chrome.footer.note} tagline={s?.tagline ?? chrome.footer.tagline} />
          </CurrencyProvider>
        </NextIntlClientProvider>
        <JsonLd data={organization(s, locale)} />
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
