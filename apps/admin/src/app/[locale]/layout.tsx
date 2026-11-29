import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import "@fontsource-variable/playfair-display";
import "@fontsource-variable/open-sans";
import "@fontsource-variable/noto-sans-ethiopic";
import "../globals.css";
import { EnvironmentBadge, SiteFooter, SiteHeader } from "@lalibela/ui";
import { deploymentBadge } from "@lalibela/web-security";
import { appUrl, publicUrl } from "@lalibela/site-config";
import { RegisterServiceWorker } from "@/components/register-service-worker";

const APP = "admin" as const;

// Rendered per request: every response carries its own script nonce.
export const dynamic = "force-dynamic";

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#6B4F3A" };

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Omit<Props, "children">): Promise<Metadata> {
  await params;
  const t = await getTranslations({ locale: "en", namespace: "meta" });
  const badge = deploymentBadge();
  return {
    metadataBase: new URL(publicUrl(APP)),
    title: { default: badge ? `[${badge.label}] ${t("title")}` : t("title"), template: `%s | ${t("title")}` },
    description: t("description"),
    robots: { index: false, follow: false },
    formatDetection: { telephone: false },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  await connection();
  const { locale } = await params;
  if (locale !== "en") notFound();
  setRequestLocale(locale);
  const t = await getTranslations("chrome");
  const links = [
    { href: appUrl("web", "en"), label: t("tours") },
    { href: appUrl("shop", "en"), label: t("shop") },
    { href: appUrl("media", "en"), label: t("stories") },
  ];
  return (
    <html lang={locale}>
      <body>
        <EnvironmentBadge badge={deploymentBadge()} />
        <NextIntlClientProvider>
          <SiteHeader brandHref={appUrl(APP, "en")} brandLabel="Lalibela Wonders" links={links} skipLabel={t("skip")} />
          <main id="main">{children}</main>
          <SiteFooter links={links} note={t("footerNote")} />
        </NextIntlClientProvider>
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
