import type { MetadataRoute } from "next";
import { appUrl, LOCALE_TAGS, LOCALES } from "@lalibela/site-config";
import { catalogSitemap, pages } from "@/lib/data";

export const dynamic = "force-dynamic";

/** Every public page of the tours site in each of its languages, with its other languages and, for tours, places and
 * festivals, their photos (an image sitemap; docs/standards/seo-and-ai.md). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];
  const fixed = ["", "/tours", "/destinations", "/festivals", "/plan", "/contact"];
  for (const path of fixed) {
    const languages = Object.fromEntries(LOCALES.map((l) => [LOCALE_TAGS[l].hreflang, appUrl("web", l, path)]));
    for (const locale of LOCALES) entries.push({ url: appUrl("web", locale, path), changeFrequency: "weekly", priority: path === "" ? 1 : 0.8, alternates: { languages } });
  }
  for (const locale of LOCALES) {
    const [records, content] = await Promise.all([catalogSitemap(locale), pages(locale)]);
    for (const r of records.data ?? []) {
      // Listed once per language it is written in; English-only records appear under English.
      if (!r.alternates[locale]) continue;
      const languages = Object.fromEntries(Object.entries(r.alternates).map(([l, slug]) => [LOCALE_TAGS[l as keyof typeof LOCALE_TAGS]?.hreflang ?? l, appUrl("web", l as never, `/${r.type}s/${slug}`)]));
      entries.push({ url: appUrl("web", locale, `/${r.type}s/${r.alternates[locale]}`), lastModified: r.updatedAtUtc, changeFrequency: "weekly", priority: r.type === "tour" ? 0.9 : 0.7, alternates: { languages },
        ...(r.images?.length ? { images: r.images } : {}) });
    }
    for (const p of content.data?.items ?? []) {
      if (p.key === "contact") continue;
      entries.push({ url: appUrl("web", locale, `/${p.slug}`), changeFrequency: "monthly", priority: p.kind === "guide" ? 0.7 : 0.4 });
    }
  }
  return entries;
}
