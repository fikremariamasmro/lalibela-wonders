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
import { appUrl, DEFAULT_LOCALE, isLocale, LOCALE_TAGS, LOCALES, publicUrl, type Locale } from "@lalibela/site-config";
import { RegisterServiceWorker } from "@/components/register-service-worker";

const APP = "media" as const;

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
  const links = [
    { href: appUrl("web", locale), label: t("tours"), current: false },
    { href: appUrl("shop", locale), label: t("shop"), current: false },
    { href: appUrl("media", locale), label: t("stories"), current: true },
  ];
  return (
    <html lang={locale}>
      <body>
        <EnvironmentBadge badge={deploymentBadge()} />
        <NextIntlClientProvider>
          <SiteHeader brandHref={appUrl(APP, locale)} brandLabel="Lalibela Wonders" links={links} skipLabel={t("skip")} />
          <main id="main">{children}</main>
          <SiteFooter links={links} note={t("footerNote")} tagline={t("tagline")} />
        </NextIntlClientProvider>
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
