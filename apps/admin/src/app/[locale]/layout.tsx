import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import "@fontsource-variable/playfair-display";
import "@fontsource-variable/open-sans";
import "@fontsource-variable/noto-sans-ethiopic";
import "../globals.css";
import { EnvironmentBadge } from "@lalibela/ui";
import { deploymentBadge } from "@lalibela/web-security";
import { publicUrl } from "@lalibela/site-config";
import { RegisterServiceWorker } from "@/components/register-service-worker";

// Rendered per request: every response carries its own script nonce (ADR 0013).
export const dynamic = "force-dynamic";

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#6B4F3A" };

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: "en", namespace: "meta" });
  const badge = deploymentBadge();
  return {
    metadataBase: new URL(publicUrl("admin")),
    title: { default: badge ? `[${badge.label}] ${t("title")}` : t("title"), template: `%s · ${t("title")}` },
    description: t("description"),
    robots: { index: false, follow: false },
    formatDetection: { telephone: false },
    // Installed on an iPhone or iPad (Add to Home Screen): its own window, title and icon (docs/standards/pwa.md).
    appleWebApp: { capable: true, title: badge ? `LW Admin ${badge.label}` : "LW Admin", statusBarStyle: "default" },
    icons: { icon: [{ url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" }, { url: "/icons/icon.svg", type: "image/svg+xml" }], apple: "/icons/apple-touch-icon.png" },
  };
}

/** The admin app's shell: the environment badge and the text provider. Signed-in pages add the navigation. */
export default async function LocaleLayout({ children, params }: Props) {
  await connection();
  const { locale } = await params;
  if (locale !== "en") notFound();
  setRequestLocale(locale);
  return (
    <html lang={locale}>
      <body className="flex h-dvh flex-col overflow-hidden">
        <EnvironmentBadge badge={deploymentBadge()} />
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
