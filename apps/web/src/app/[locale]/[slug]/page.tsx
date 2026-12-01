import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, MessageCircle } from "lucide-react";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@lalibela/site-config";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { JsonLd } from "@/components/json-ld";
import { Markdown } from "@/components/markdown";
import { Picture } from "@/components/picture";
import { page as loadPage, resolveRedirect, settings, type Page } from "@/lib/data";
import { origin, pageMetadata } from "@/lib/seo";
import { whatsappHref } from "@/lib/whatsapp";

type Props = { params: Promise<{ locale: string; slug: string }> };

/** A content page of the tours site (about, legal, guides), or an old address that redirects, or not found. */
async function load(locale: Locale, slug: string): Promise<Page> {
  const result = await loadPage(locale, slug);
  if (result.data && "redirect" in result.data) permanentRedirect(`/${locale}${result.data.redirect ? `/${result.data.redirect}` : ""}`);
  if (result.data) return result.data as Page;
  const moved = await resolveRedirect(`/${locale}/${slug}`);
  if (moved.data) (moved.data.statusCode === 302 ? redirect : permanentRedirect)(moved.data.to);
  notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale: Locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const x = await load(locale, slug);
  return pageMetadata({ locale, title: x.seoTitle ?? x.title, description: x.seoDescription ?? x.answer ?? x.summary, image: x.cover,
    paths: Object.fromEntries(Object.entries(x.alternates).map(([l, s]) => [l, `/${s}`])) });
}

export default async function ContentPage({ params }: Props) {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("pages");
  const [x, s] = await Promise.all([load(locale, slug), settings(locale)]);
  const updated = x.reviewedAtUtc ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(x.reviewedAtUtc)) : null;
  const legal = x.kind === "legal";
  return (
    <>
      <section className={x.cover && !legal ? "lw-detail-hero lw-detail-hero-short" : "lw-page-head"}>
        {x.cover && !legal ? <><Picture image={x.cover} locale={locale} sizes="100vw" priority className="lw-fill" /><span className="lw-home-hero-shade" aria-hidden="true" /></> : null}
        <div className={x.cover && !legal ? "lw-container lw-detail-hero-inner" : "lw-container"}>
          <Breadcrumbs origin={origin()} items={[{ label: t("home"), href: `/${locale}` }, { label: x.title, href: `/${locale}/${slug}` }]} />
          <h1>{x.title}</h1>
          {x.summary && !legal ? <p className={x.cover ? "lw-hero-lead" : undefined}>{x.summary}</p> : null}
          {legal && updated ? <p className="lw-note">{t("updated", { date: updated })}</p> : null}
        </div>
      </section>
      <section className="lw-band lw-band-tight">
        <div className="lw-container lw-article">
          {x.answer ? <p className="lw-answer">{x.answer}</p> : null}
          <Markdown text={x.body} className="lw-prose" />
          {x.faqs.length > 0 ? (
            <section aria-labelledby="faq"><h2 id="faq">{t("faq")}</h2>
              <div className="lw-faq">{x.faqs.map((f) => <details key={f.question}><summary>{f.question}</summary><p>{f.answer}</p></details>)}</div>
            </section>
          ) : null}
          {x.links.length > 0 ? (
            <section aria-labelledby="next"><h2 id="next">{t("next")}</h2>
              <ul className="lw-link-list">{x.links.map((l) => (
                <li key={l.slug}><Link href={`/${locale}/${l.type}s/${l.slug}`} className="lw-link-arrow">{l.heading}<ArrowRight size={16} aria-hidden="true" /></Link></li>
              ))}</ul>
            </section>
          ) : null}
          {x.kind === "guide" && updated ? <p className="lw-note">{t("updated", { date: updated })}</p> : null}
          {!legal ? (
            <div className="lw-strip lw-strip-small">
              <div><h2>{t("askTitle")}</h2><p>{t("askText")}</p></div>
              <a className="lw-cta lw-cta-gold" href={whatsappHref(t("whatsappMessage", { page: x.title }), s.data?.whatsApp)} rel="noopener"><MessageCircle size={18} aria-hidden="true" />{t("askCta")}</a>
            </div>
          ) : null}
        </div>
      </section>
      {x.key === "about" ? <JsonLd data={{ "@context": "https://schema.org", "@type": "AboutPage", name: x.title, url: `${origin()}/${locale}/${slug}`, about: { "@id": `${origin()}/#organization` } }} /> : null}
      {x.faqs.length > 0 ? <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: x.faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })) }} /> : null}
    </>
  );
}
