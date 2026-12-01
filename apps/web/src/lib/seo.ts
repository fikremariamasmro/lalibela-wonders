import type { Metadata } from "next";
import { appUrl, LOCALE_TAGS, LOCALES, ORGANIZATION_ID_PATH, publicUrl, type Locale } from "@lalibela/site-config";
import type { Image, SiteSettings } from "./data";

/** The site's origin for absolute links in structured data. */
export const origin = () => publicUrl("web");

/** canonical + hreflang for a page that exists in `alternates` (locale → path after the locale), and x-default to English. */
export function alternatesFor(locale: Locale, paths: Partial<Record<string, string>>): Metadata["alternates"] {
  const languages: Record<string, string> = {};
  for (const l of LOCALES) if (paths[l] !== undefined) languages[LOCALE_TAGS[l].hreflang] = appUrl("web", l, paths[l]);
  if (paths.en !== undefined) languages["x-default"] = appUrl("web", "en", paths.en);
  return { canonical: appUrl("web", locale, paths[locale] ?? ""), languages };
}

/** A page's title, description, canonical, languages and social card. */
export function pageMetadata({ locale, title, description, paths, image }: {
  locale: Locale; title: string; description?: string | null; paths: Partial<Record<string, string>>; image?: Image | null;
}): Metadata {
  const og = image?.sources.filter((s) => s.format === "jpeg").sort((a, b) => Math.abs(a.width - 1280) - Math.abs(b.width - 1280))[0];
  return {
    title, description: description ?? undefined, alternates: alternatesFor(locale, paths),
    openGraph: { title, description: description ?? undefined, url: appUrl("web", locale, paths[locale] ?? ""), locale: LOCALE_TAGS[locale].og, type: "website",
      images: og ? [{ url: og.url, width: og.width, height: og.height, alt: image?.alt[locale] ?? image?.alt.en }] : undefined },
    twitter: { card: og ? "summary_large_image" : "summary", title, description: description ?? undefined },
  };
}

/** One entity on every page: the travel agency, its contacts, address and profiles (docs/standards/seo-and-ai.md). */
export function organization(s: SiteSettings | null, locale: Locale) {
  const o = origin();
  return {
    "@context": "https://schema.org",
    "@type": ["TravelAgency", "LocalBusiness", "Organization"],
    "@id": `${o}${ORGANIZATION_ID_PATH}`,
    name: s?.businessName ?? "Lalibela Wonders Tours",
    legalName: s?.legalName ?? undefined,
    url: appUrl("web", locale),
    logo: `${o}/brand/logo-256.png`,
    image: `${o}/brand/logo-256.png`,
    telephone: s?.phone ?? undefined,
    email: s?.email ?? undefined,
    address: s?.town ? { "@type": "PostalAddress", streetAddress: s.street ?? undefined, addressLocality: s.town, addressRegion: s.region ?? undefined, postalCode: s.postalCode ?? undefined, addressCountry: s.country ?? undefined } : undefined,
    geo: s?.latitude != null && s.longitude != null ? { "@type": "GeoCoordinates", latitude: s.latitude, longitude: s.longitude } : undefined,
    sameAs: Object.values(s?.social ?? {}),
    knowsLanguage: ["en", "de", "fr"],
  };
}
