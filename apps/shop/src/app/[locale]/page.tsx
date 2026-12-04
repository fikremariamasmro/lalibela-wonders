import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, BadgeCheck, HandHeart, Landmark, Mail, ShoppingBag, Truck } from "lucide-react";
import { appUrl, isLocale, type Locale } from "@lalibela/site-config";
import { artisans, categories, products } from "@/lib/data";
import { Picture } from "@/components/picture";
import { ProductCard } from "@/components/product-card";

/** The shop's front: a featured piece, the kinds of craft, pieces to start with, the makers, and how buying works. */
export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const [productsResult, categoriesResult, artisansResult] = await Promise.all([products(locale), categories(locale), artisans(locale)]);
  const items = productsResult.data?.items ?? [];
  const hero = items.find((p) => p.featured && p.cover) ?? items.find((p) => p.cover);
  const featured = [...items.filter((p) => p.featured), ...items.filter((p) => !p.featured)].slice(0, 8);
  // A category without its own cover shows its first piece's photo.
  const cats = (categoriesResult.data ?? []).filter((c) => c.count > 0)
    .map((c) => ({ ...c, cover: c.cover ?? items.find((p) => p.category?.slug === c.slug && p.cover)?.cover ?? null }));
  const makers = (artisansResult.data ?? []).slice(0, 3);
  const home = `/${locale}`;
  const trust = [
    { icon: HandHeart, text: t("trust1") },
    { icon: BadgeCheck, text: t("trust2") },
    { icon: Truck, text: t("trust3") },
    { icon: Landmark, text: t("trust4") },
  ];
  const steps = [
    { icon: ShoppingBag, title: t("s1Title"), text: t("s1Text") },
    { icon: Mail, title: t("s2Title"), text: t("s2Text") },
    { icon: Landmark, title: t("s3Title"), text: t("s3Text") },
    { icon: Truck, title: t("s4Title"), text: t("s4Text") },
  ];

  return (
    <>
      <section className="lw-home-hero lw-shop-hero">
        {hero ? <Picture image={hero.cover} locale={locale} sizes="100vw" priority className="lw-fill" /> : null}
        <div className="lw-home-hero-shade" aria-hidden="true" />
        <div className="lw-container lw-home-hero-inner">
          <span className="lw-hero-eyebrow">{t("eyebrow")}</span>
          <h1>{t.rich("title", { em: (c) => <em>{c}</em> })}</h1>
          <p className="lw-hero-lead">{t("lead")}</p>
          <div className="lw-hero-actions">
            <Link href={`${home}/products`} className="lw-cta lw-cta-gold">{t("cta")} <ArrowRight size={18} aria-hidden="true" /></Link>
            <a href="#how" className="lw-cta lw-cta-outline">{t("ctaHow")}</a>
          </div>
        </div>
      </section>

      <div className="lw-trust" role="list" aria-label={t("trustLabel")}>
        <div className="lw-container lw-trust-inner">
          {trust.map(({ icon: Icon, text }) => <span key={text} role="listitem"><Icon size={18} aria-hidden="true" />{text}</span>)}
        </div>
      </div>

      {cats.length > 1 ? (
        <section className="lw-band lw-band-tight">
          <div className="lw-container">
            <div className="lw-band-head"><h2>{t("categoriesTitle")}</h2><p>{t("categoriesLead")}</p></div>
            <div className="lw-category-grid">
              {cats.map((c) => (
                <Link key={c.slug} href={`${home}/category/${c.slug}`} className="lw-category-card">
                  <Picture image={c.cover} locale={locale} sizes="(max-width: 640px) 50vw, 300px" className="lw-fill" />
                  <span className="lw-dest-card-shade" aria-hidden="true" />
                  <span className="lw-category-card-text"><strong>{c.name}</strong><span>{t("pieces", { count: c.count })}</span></span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="lw-band lw-band-tight">
        <div className="lw-container">
          <div className="lw-band-head lw-band-head-row">
            <div><h2>{t("featuredTitle")}</h2><p>{t("featuredLead")}</p></div>
            {items.length > 0 ? <Link href={`${home}/products`} className="lw-link-arrow">{t("seeAll")} <ArrowRight size={16} aria-hidden="true" /></Link> : null}
          </div>
          {featured.length > 0 ? (
            <div className="lw-product-grid">{featured.map((p) => <ProductCard key={p.slug} product={p} locale={locale} />)}</div>
          ) : (
            <div className="lw-empty"><p>{t("empty")}</p></div>
          )}
        </div>
      </section>

      <section className="lw-band lw-band-sand" id="how">
        <div className="lw-container">
          <div className="lw-band-head"><h2>{t("promiseTitle")}</h2><p>{t("promiseLead")}</p></div>
          <ol className="lw-steps">
            {steps.map(({ icon: Icon, title, text }, i) => (
              <li key={title}>
                <span className="lw-steps-icon"><Icon size={22} aria-hidden="true" /><span className="lw-steps-n">{i + 1}</span></span>
                <div><h3>{title}</h3><p>{text}</p></div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {makers.length > 0 ? (
        <section className="lw-band lw-band-tight">
          <div className="lw-container">
            <div className="lw-band-head lw-band-head-row">
              <div><h2>{t("makersTitle")}</h2><p>{t("makersLead")}</p></div>
              <Link href={`${home}/artisans`} className="lw-link-arrow">{t("makersAll")} <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
            <ul className="lw-artisan-list lw-artisan-list-short">
              {makers.map((a) => (
                <li key={a.name} className="lw-artisan">
                  <Picture image={a.photo} locale={locale} sizes="96px" className="lw-artisan-photo" />
                  <div><h3>{a.name}</h3>{a.place ? <p className="lw-artisan-place">{a.place}</p> : null}{a.story ? <p className="lw-artisan-story">{a.story}</p> : null}</div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      <section className="lw-band lw-band-tight">
        <div className="lw-container">
          <div className="lw-strip">
            <div><h2>{t("toursTitle")}</h2><p>{t("toursText")}</p></div>
            <a href={appUrl("web", locale)} className="lw-cta lw-cta-gold">{t("toursCta")} <ArrowRight size={18} aria-hidden="true" /></a>
          </div>
        </div>
      </section>
    </>
  );
}
