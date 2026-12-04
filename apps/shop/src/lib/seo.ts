import type { Metadata } from "next";
import { appUrl, LOCALE_TAGS, LOCALES, ORGANIZATION_ID_PATH, publicUrl, type Locale } from "@lalibela/site-config";
import type { Image, SiteSettings } from "./data";

/** The shop's origin for absolute links in structured data. */
export const origin = () => publicUrl("shop");

/** canonical + hreflang for a page that exists in `paths` (locale → path after the locale), and x-default to English. */
export function alternatesFor(locale: Locale, paths: Partial<Record<string, string>>): Metadata["alternates"] {
  const languages: Record<string, string> = {};
  for (const l of LOCALES) if (paths[l] !== undefined) languages[LOCALE_TAGS[l].hreflang] = appUrl("shop", l, paths[l]);
  if (paths.en !== undefined) languages["x-default"] = appUrl("shop", "en", paths.en);
  return { canonical: appUrl("shop", locale, paths[locale] ?? ""), languages };
}

/** A page's title, description, canonical, languages and social card. */
export function pageMetadata({ locale, title, description, paths, image, index = true }: {
  locale: Locale; title: string; description?: string | null; paths: Partial<Record<string, string>>; image?: Image | null; index?: boolean;
}): Metadata {
  const og = image?.sources.filter((s) => s.format === "jpeg").sort((a, b) => Math.abs(a.width - 1280) - Math.abs(b.width - 1280))[0];
  return {
    title, description: description ?? undefined, alternates: alternatesFor(locale, paths),
    ...(index ? {} : { robots: { index: false, follow: false } }),
    openGraph: { title, description: description ?? undefined, url: appUrl("shop", locale, paths[locale] ?? ""), locale: LOCALE_TAGS[locale].og, type: "website",
      images: og ? [{ url: og.url, width: og.width, height: og.height, alt: image?.alt[locale] ?? image?.alt.en }] : undefined },
    twitter: { card: og ? "summary_large_image" : "summary", title, description: description ?? undefined },
  };
}

/** The shop as a store of the same business as the tours site (one organisation, docs/standards/seo-and-ai.md). */
export function store(s: SiteSettings | null, locale: Locale) {
  return {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    name: s?.businessName ?? "Lalibela Wonders Shop",
    url: appUrl("shop", locale),
    logo: `${origin()}/brand/logo-256.png`,
    telephone: s?.phone ?? undefined,
    email: s?.email ?? undefined,
    parentOrganization: { "@id": `${publicUrl("web")}${ORGANIZATION_ID_PATH}` },
    knowsLanguage: ["en", "de", "fr"],
  };
}
