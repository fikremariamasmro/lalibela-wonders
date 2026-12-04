import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, BadgeCheck, Mail, MapPin, Truck } from "lucide-react";
import Link from "next/link";
import { appUrl, isLocale, type Locale } from "@lalibela/site-config";
import { isMoved, product, products, thumbUrl, type Product } from "@/lib/data";
import { origin, pageMetadata } from "@/lib/seo";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { BuyBox } from "@/components/buy-box";
import { Gallery } from "@/components/gallery";
import { JsonLd } from "@/components/json-ld";
import { Markdown } from "@/components/markdown";
import { Picture } from "@/components/picture";
import { ProductCard } from "@/components/product-card";

type Props = { params: Promise<{ locale: string; slug: string }> };
const lang = (raw: string): Locale => (isLocale(raw) ? raw : "en");
const weight = (g: number) => (g >= 1000 ? `${(g / 1000).toLocaleString("en", { maximumFractionDigits: 1 })} kg` : `${g} g`);

async function load(locale: Locale, slug: string): Promise<Product> {
  const result = await product(locale, slug);
  const x = result.data;
  if (!x) notFound();
  if (isMoved(x)) {
    if (!x.moved.slug) notFound();
    permanentRedirect(`/${locale}/products/${x.moved.slug}`);
  }
  return x;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale = lang(raw);
  const result = await product(locale, slug);
  const x = result.data;
  if (!x || isMoved(x)) return {};
  return pageMetadata({ locale, title: x.seoTitle, description: x.seoDescription, image: x.cover,
    paths: Object.fromEntries(Object.entries(x.alternates).map(([l, s]) => [l, `/products/${s}`])) });
}

/** One piece: photos, choice and cart, its story and maker, and what buying it involves. */
export default async function ProductPage({ params }: Props) {
  const { locale: raw, slug } = await params;
  const locale = lang(raw);
  setRequestLocale(locale);
  const t = await getTranslations("product");
  const x = await load(locale, slug);
  // More of the same kind (or anything else in stock), to keep looking.
  const others = ((await products(locale, x.category ? { category: x.category.slug } : {})).data?.items ?? []).filter((p) => p.slug !== x.slug && p.inStock);
  const more = others.slice(0, 4);
  const home = `/${locale}`;
  const images = [...(x.cover ? [x.cover] : []), ...x.gallery.filter((g) => g.id !== x.cover?.id)];
  const crumbs = [
    { label: t("home"), href: home },
    { label: t("all"), href: `${home}/products` },
    ...(x.category ? [{ label: x.category.name, href: `${home}/category/${x.category.slug}` }] : []),
    { label: x.title, href: `${home}/products/${x.slug}` },
  ];
  const url = appUrl("shop", locale, `/products/${x.slug}`);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: x.title,
    description: x.seoDescription,
    image: images.flatMap((i) => i.sources.filter((s) => s.format === "jpeg").sort((a, b) => b.width - a.width).slice(0, 1).map((s) => s.url)),
    sku: x.variants[0]?.sku,
    category: x.category?.name,
    material: x.materials.length ? x.materials.join(", ") : undefined,
    countryOfOrigin: "ET",
    brand: { "@type": "Brand", name: "Lalibela Wonders" },
    url,
    offers: x.variants.map((v) => ({
      "@type": "Offer", sku: v.sku, name: v.option ?? undefined, price: (v.priceCents / 100).toFixed(2), priceCurrency: "USD", url,
      availability: v.available > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock", itemCondition: "https://schema.org/NewCondition",
    })),
  };

  return (
    <>
      <div className="lw-container lw-product-top">
        <Breadcrumbs items={crumbs} origin={origin()} />
      </div>
      <div className="lw-container lw-product-layout">
        <div className="lw-product-gallery"><Gallery images={images} locale={locale} /></div>
        <div className="lw-product-side">
          <div className="lw-book-card">
            {x.category ? <Link href={`${home}/category/${x.category.slug}`} className="lw-eyebrow-dark lw-product-kind">{x.category.name}</Link> : null}
            <h1 className="lw-product-title">{x.title}</h1>
            {x.artisan ? <p className="lw-product-maker">{t("madeBy", { name: x.artisan.name })}{x.artisan.place ? ` · ${x.artisan.place}` : ""}</p> : null}
            {x.summary ? <p className="lw-product-summary">{x.summary}</p> : null}
            <BuyBox locale={locale} slug={x.slug} title={x.title} image={thumbUrl(x.cover)} variants={x.variants} />
            <ul className="lw-book-points">
              <li><BadgeCheck size={16} aria-hidden="true" />{t("pointNew")}</li>
              <li><Truck size={16} aria-hidden="true" />{t("pointShipping")}</li>
              <li><Mail size={16} aria-hidden="true" />{t("pointPay")}</li>
            </ul>
            <details className="lw-product-delivery">
              <summary>{t("deliveryTitle")}</summary>
              <ol>
                <li>{t("delivery1")}</li>
                <li>{t("delivery2")}</li>
                <li>{t("delivery3")}</li>
              </ol>
            </details>
          </div>
        </div>

        <div className="lw-product-more">
          {x.body ? (
            <section>
              <h2>{t("about")}</h2>
              <Markdown text={x.body} className="lw-prose" />
            </section>
          ) : null}
          {x.materials.length || x.origin || x.care || x.variants.some((v) => v.weightGrams > 0) ? (
            <section>
              <h2>{t("details")}</h2>
              <dl className="lw-facts">
                {x.materials.length ? <div><dt>{t("materials")}</dt><dd className="lw-cap">{x.materials.join(", ")}</dd></div> : null}
                <div><dt><MapPin size={14} aria-hidden="true" />{t("origin")}</dt><dd>{x.origin ?? t("originDefault")}</dd></div>
                {x.variants.length === 1 && x.variants[0]!.weightGrams > 0 ? <div><dt>{t("weight")}</dt><dd>{weight(x.variants[0]!.weightGrams)}</dd></div> : null}
              </dl>
              {x.care ? <><h3 className="lw-care-title">{t("care")}</h3><Markdown text={x.care} className="lw-prose" /></> : null}
            </section>
          ) : null}
          {x.artisan ? (
            <section>
              <h2>{t("maker")}</h2>
              <div className="lw-artisan">
                <Picture image={x.artisan.photo} locale={locale} sizes="96px" className="lw-artisan-photo" />
                <div>
                  <h3>{x.artisan.name}</h3>
                  {x.artisan.place ? <p className="lw-artisan-place">{x.artisan.place}</p> : null}
                  {x.artisan.story ? <p className="lw-artisan-story">{x.artisan.story}</p> : null}
                </div>
              </div>
            </section>
          ) : null}
          <section className="lw-declaration">
            <BadgeCheck size={22} aria-hidden="true" />
            <div><h2>{t("declarationTitle")}</h2><p>{t("declarationText")}</p></div>
          </section>
        </div>
      </div>

      {more.length > 0 ? (
        <section className="lw-band lw-band-sand lw-product-related">
          <div className="lw-container">
            <div className="lw-band-head lw-band-head-row">
              <div><h2>{x.category ? t("moreOf", { kind: x.category.name }) : t("moreAll")}</h2></div>
              <Link href={x.category ? `${home}/category/${x.category.slug}` : `${home}/products`} className="lw-link-arrow">{t("seeAll")} <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
            <div className="lw-product-grid">{more.map((p) => <ProductCard key={p.slug} product={p} locale={locale} showCategory={!x.category} />)}</div>
          </div>
        </section>
      ) : null}
      <JsonLd data={jsonLd} />
    </>
  );
}
