import type { MetadataRoute } from "next";
import { appUrl, LOCALE_TAGS, LOCALES } from "@lalibela/site-config";

export const dynamic = "force-dynamic";

/** The pages of the media app in every language; content pages join as their modules land. */
export default function sitemap(): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(LOCALES.map((l) => [LOCALE_TAGS[l].hreflang, appUrl("media", l)]));
  return LOCALES.map((locale) => ({ url: appUrl("media", locale), changeFrequency: "weekly", priority: 1, alternates: { languages } }));
}
