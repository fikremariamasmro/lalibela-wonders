import type { MetadataRoute } from "next";
import { appUrl, LOCALE_TAGS, LOCALES } from "@lalibela/site-config";

export const dynamic = "force-dynamic";

/** The pages of the shop app in every language; content pages join as their modules land. */
export default function sitemap(): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(LOCALES.map((l) => [LOCALE_TAGS[l].hreflang, appUrl("shop", l)]));
  return LOCALES.map((locale) => ({ url: appUrl("shop", locale), changeFrequency: "weekly", priority: 1, alternates: { languages } }));
}
