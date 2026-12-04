import type { MetadataRoute } from "next";
import { appUrl, LOCALE_TAGS, LOCALES } from "@lalibela/site-config";
import { categories, products } from "@/lib/data";

export const dynamic = "force-dynamic";

/** The shop's pages in every language: home, lists, categories and each piece for sale (with its photo). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const same = (path: string) => ({ languages: Object.fromEntries(LOCALES.map((l) => [LOCALE_TAGS[l].hreflang, appUrl("shop", l, path)])) });
  const fixed = LOCALES.flatMap((locale) => [
    { url: appUrl("shop", locale), changeFrequency: "weekly" as const, priority: 1, alternates: same("") },
    { url: appUrl("shop", locale, "/products"), changeFrequency: "daily" as const, priority: 0.9, alternates: same("/products") },
    { url: appUrl("shop", locale, "/artisans"), changeFrequency: "monthly" as const, priority: 0.5, alternates: same("/artisans") },
  ]);
  const perLocale = await Promise.all(LOCALES.map(async (locale) => {
    const [list, cats] = await Promise.all([products(locale), categories(locale)]);
    return [
      ...(cats.data ?? []).filter((c) => c.count > 0).map((c) => ({ url: appUrl("shop", locale, `/category/${c.slug}`), changeFrequency: "weekly" as const, priority: 0.7 })),
      ...(list.data?.items ?? []).map((p) => {
        const image = p.cover?.sources.find((s) => s.format === "jpeg" && s.width >= 960)?.url;
        return { url: appUrl("shop", locale, `/products/${p.slug}`), changeFrequency: "weekly" as const, priority: 0.8, images: image ? [image] : undefined };
      }),
    ];
  }));
  return [...fixed, ...perLocale.flat()];
}
