import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { appUrl, ORGANIZATION_ID_PATH, publicUrl, type Locale } from "@lalibela/site-config";
import type { Category, ProductCard } from "@/lib/data";
import { origin } from "@/lib/seo";
import { Breadcrumbs } from "./breadcrumbs";
import { ProductGrid } from "./product-grid";
import { CurrencyNote } from "./currency";
import { JsonLd } from "./json-ld";

/** All pieces, or one category's: a head, chips for the categories, and the sortable grid. */
export async function ListPage({ locale, items, cats, current }: { locale: Locale; items: ProductCard[]; cats: Category[]; current: Category | null }) {
  const t = await getTranslations("products");
  const home = `/${locale}`;
  const crumbs = [{ label: t("home"), href: home }, { label: t("title"), href: `${home}/products` }, ...(current ? [{ label: current.name, href: `${home}/category/${current.slug}` }] : [])];
  return (
    <>
      <header className="lw-page-head">
        <div className="lw-container">
          <Breadcrumbs items={crumbs} origin={origin()} />
          <h1>{current?.name ?? t("title")}</h1>
          <p>{current?.summary ?? t("lead")}</p>
        </div>
      </header>
      <div className="lw-container lw-band-tight">
        {cats.length > 1 ? (
          <nav aria-label={t("categories")} className="lw-filter-chips lw-category-chips">
            <Link href={`${home}/products`} className="lw-filter-chip" aria-current={current ? undefined : "true"}>{t("all")}</Link>
            {cats.map((c) => (
              <Link key={c.slug} href={`${home}/category/${c.slug}`} className="lw-filter-chip" aria-current={current?.slug === c.slug ? "true" : undefined}>
                {c.name} <span className="lw-chip-count">{c.count}</span>
              </Link>
            ))}
          </nav>
        ) : null}
        {items.length > 0 ? <ProductGrid items={items} locale={locale} showCategory={!current} /> : <div className="lw-empty"><p>{t("empty")}</p></div>}
        <CurrencyNote />
      </div>
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: current?.name ?? t("title"),
        description: current?.summary ?? t("lead"),
        url: current ? appUrl("shop", locale, `/category/${current.slug}`) : appUrl("shop", locale, "/products"),
        inLanguage: locale,
        isPartOf: { "@type": "WebSite", name: "Lalibela Wonders Shop", url: publicUrl("shop") },
        publisher: { "@id": `${publicUrl("web")}${ORGANIZATION_ID_PATH}` },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: items.length,
          itemListElement: items.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: appUrl("shop", locale, `/products/${p.slug}`), name: p.title })),
        },
      }} />
    </>
  );
}
