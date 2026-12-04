import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { isLocale, type Locale } from "@lalibela/site-config";
import { categories, products } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";
import { ListPage } from "@/components/list-page";

type Props = { params: Promise<{ locale: string; slug: string }> };
const lang = (raw: string): Locale => (isLocale(raw) ? raw : "en");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale = lang(raw);
  const c = (await categories(locale)).data?.find((x) => x.slug === slug);
  if (!c) return {};
  // Category slugs are per language and the list doesn't link them across languages, so only this page's own address.
  return pageMetadata({ locale, title: c.name, description: c.summary, image: c.cover, paths: { [locale]: `/category/${slug}` } });
}

/** One kind of craft. */
export default async function CategoryPage({ params }: Props) {
  const { locale: raw, slug } = await params;
  const locale = lang(raw);
  setRequestLocale(locale);
  const [cats, list] = await Promise.all([categories(locale), products(locale, { category: slug })]);
  const all = cats.data ?? [];
  const current = all.find((c) => c.slug === slug);
  if (!current) notFound();
  return <ListPage locale={locale} items={list.data?.items ?? []} cats={all.filter((c) => c.count > 0)} current={current} />;
}
