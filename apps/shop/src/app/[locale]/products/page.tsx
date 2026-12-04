import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { isLocale, LOCALES, type Locale } from "@lalibela/site-config";
import { categories, products } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";
import { ListPage } from "@/components/list-page";

type Props = { params: Promise<{ locale: string }> };
const lang = (raw: string): Locale => (isLocale(raw) ? raw : "en");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = lang((await params).locale);
  const t = await getTranslations({ locale, namespace: "products" });
  return pageMetadata({ locale, title: t("title"), description: t("lead"), paths: Object.fromEntries(LOCALES.map((l) => [l, "/products"])) });
}

/** Every piece for sale. */
export default async function Products({ params }: Props) {
  const locale = lang((await params).locale);
  setRequestLocale(locale);
  const [list, cats] = await Promise.all([products(locale), categories(locale)]);
  return <ListPage locale={locale} items={list.data?.items ?? []} cats={(cats.data ?? []).filter((c) => c.count > 0)} current={null} />;
}
