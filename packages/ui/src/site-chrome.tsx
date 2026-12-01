import type React from "react";
import { BookOpen, Camera, Check, ChevronDown, Church, Film, Gem, Globe, Hand, Menu, Mountain, Shirt, Sparkles, Users, X, type LucideIcon } from "lucide-react";
import { BrandMark } from "./brand/brand-mark";
import { NavLink } from "./nav-link";

export interface ChromeLink {
  href: string;
  label: string;
  current?: boolean;
}

export interface ChromeLanguage {
  code: string;
  /** The language's own name: "Deutsch", not "German". */
  label: string;
  href: string;
  current: boolean;
}

export interface ChromeLabels {
  skip: string;
  menu: string;
  language: string;
  /** The header's call to action, such as "Plan your trip on WhatsApp". */
  cta?: { href: string; label: string };
}

function Languages({ languages, label, variant }: { languages: ChromeLanguage[]; label: string; variant: "menu" | "list" }) {
  const current = languages.find((l) => l.current);
  if (variant === "list") {
    return (
      <ul className="lw-lang-list" aria-label={label}>
        {languages.map((l) => <li key={l.code}><a href={l.href} hrefLang={l.code} lang={l.code} aria-current={l.current ? "true" : undefined}>{l.label}</a></li>)}
      </ul>
    );
  }
  return (
    <details className="lw-lang">
      <summary aria-label={`${label}: ${current?.label ?? ""}`}><Globe size={16} aria-hidden="true" /><span>{current?.code.toUpperCase()}</span><ChevronDown size={14} aria-hidden="true" /></summary>
      <ul>
        {languages.map((l) => (
          <li key={l.code}><a href={l.href} hrefLang={l.code} lang={l.code} aria-current={l.current ? "true" : undefined}>{l.label}{l.current ? <Check size={14} aria-hidden="true" /> : null}</a></li>
        ))}
      </ul>
    </details>
  );
}

/**
 * The header every public app shares: the logo, the site's own sections, the language and a way to get in
 * touch. Each site is its own business; the header never links to the others. On a phone the links fold into a menu that
 * works without JavaScript. Links are plain anchors: cross-app links are absolute.
 */
export function SiteHeader({ brandHref, brandLabel, links, labels, languages = [], extra }: {
  brandHref: string; brandLabel: string; links: ChromeLink[]; labels: ChromeLabels; languages?: ChromeLanguage[];
  /** More controls beside the language menu, such as the tours site's currency. */
  extra?: React.ReactNode;
}) {
  return (
    <header className="lw-site-header">
      <a className="lw-skip" href="#main">{labels.skip}</a>
      <div className="lw-container lw-site-header-inner">
        <a className="lw-site-brand" href={brandHref} aria-label={brandLabel}>
          <BrandMark size={44} title="" />
          <span className="lw-site-brand-name">Lalibela <span>Wonders</span></span>
        </a>
        <nav aria-label={brandLabel} className="lw-site-nav">
          <ul>
            {links.map((link) => (
              <li key={link.href}><NavLink href={link.href} current={link.current}>{link.label}</NavLink></li>
            ))}
          </ul>
        </nav>
        <div className="lw-site-actions">
          {extra}
          {languages.length > 1 ? <Languages languages={languages} label={labels.language} variant="menu" /> : null}
          {labels.cta ? <a className="lw-cta lw-cta-gold lw-cta-small" href={labels.cta.href} rel="noopener">{labels.cta.label}</a> : null}
        </div>
        <details className="lw-site-menu">
          <summary aria-label={labels.menu}><Menu size={22} aria-hidden="true" className="lw-icon-open" /><X size={22} aria-hidden="true" className="lw-icon-close" /></summary>
          <div className="lw-site-menu-panel">
            <nav aria-label={brandLabel}>
              <ul>{links.map((link) => <li key={link.href}><NavLink href={link.href} current={link.current}>{link.label}</NavLink></li>)}</ul>
            </nav>
            {languages.length > 1 ? <div><p className="lw-site-menu-label">{labels.language}</p><Languages languages={languages} label={labels.language} variant="list" /></div> : null}
            {extra ? <div className="lw-site-menu-extra">{extra}</div> : null}
            {labels.cta ? <a className="lw-cta lw-cta-gold" href={labels.cta.href} rel="noopener">{labels.cta.label}</a> : null}
          </div>
        </details>
      </div>
    </header>
  );
}

export interface FooterColumn {
  title: string;
  links: { href: string; label: string; lang?: string }[];
}

export function SiteFooter({ columns, note, tagline }: { columns: FooterColumn[]; note: string; tagline?: string }) {
  return (
    <footer className="lw-site-footer" id="contact">
      <div className="lw-container">
        <div className="lw-site-footer-top">
          <div className="lw-site-footer-brand">
            <span className="lw-site-brand"><BrandMark size={52} title="" /><span className="lw-site-brand-name">Lalibela <span>Wonders</span></span></span>
            {tagline ? <p>{tagline}</p> : null}
          </div>
          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title} className="lw-site-footer-col">
              <h2>{column.title}</h2>
              <ul>{column.links.map((link) => <li key={link.href}><a href={link.href} lang={link.lang} hrefLang={link.lang}>{link.label}</a></li>)}</ul>
            </nav>
          ))}
        </div>
        <p className="lw-site-footer-bottom">© {new Date().getFullYear()} {note}</p>
      </div>
    </footer>
  );
}

const ICONS: Record<string, LucideIcon> = { church: Church, festival: Sparkles, guide: Users, mountain: Mountain, cross: Gem, hand: Hand, textile: Shirt, film: Film, book: BookOpen, camera: Camera };

export interface PlaceholderHome {
  eyebrow: string;
  title: string;
  /** Part of the title in gold. */
  highlight?: string;
  lead: string;
  primary: { href: string; label: string };
  secondary?: { href: string; label: string };
  featuresTitle: string;
  featuresLead: string;
  features: { icon: keyof typeof ICONS | string; title: string; text: string }[];
  strip?: { title: string; text: string; href: string; label: string };
  /** Short facts under the hero's buttons: a number or word in gold and what it means. */
  facts?: { value: string; label: string }[];
}

/** A division's home until its real pages land (implementation plan, Phase 1.3 onwards): hero, what is coming, and a way on. */
export function HomePlaceholder({ home }: { home: PlaceholderHome }) {
  const at = home.highlight ? home.title.indexOf(home.highlight) : -1;
  const title = at < 0 ? home.title : <>{home.title.slice(0, at)}<em>{home.highlight}</em>{home.title.slice(at + home.highlight!.length)}</>;
  return (
    <>
      <section className="lw-hero">
        <div className="lw-container lw-hero-inner">
          <div>
            <span className="lw-hero-eyebrow">{home.eyebrow}</span>
            <h1>{title}</h1>
            <p className="lw-hero-lead">{home.lead}</p>
            <div className="lw-hero-actions">
              <a className="lw-cta lw-cta-gold" href={home.primary.href}>{home.primary.label}</a>
              {home.secondary ? <a className="lw-cta lw-cta-outline" href={home.secondary.href}>{home.secondary.label}</a> : null}
            </div>
            {home.facts?.length ? (
              <dl className="lw-hero-facts">
                {home.facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}
              </dl>
            ) : null}
          </div>
          <div className="lw-hero-art" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element -- the brand roundel, a fixed local asset */}
            <img src="/brand/logo-256.png" alt="" width={256} height={256} />
          </div>
        </div>
      </section>
      <section className="lw-band lw-band-sand" id="highlights">
        <div className="lw-container">
          <div className="lw-band-head"><h2>{home.featuresTitle}</h2><p>{home.featuresLead}</p></div>
          <div className="lw-cards">
            {home.features.map((f, i) => {
              const Icon = ICONS[f.icon] ?? Sparkles;
              return (
                <article key={f.title} className="lw-card-feature">
                  <span className="lw-card-number" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                  <span className="lw-card-icon"><Icon size={24} aria-hidden="true" /></span>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>
      {home.strip ? (
        <section className="lw-band">
          <div className="lw-container">
            <div className="lw-strip">
              <div><h2>{home.strip.title}</h2><p>{home.strip.text}</p></div>
              <a className="lw-cta lw-cta-gold" href={home.strip.href}>{home.strip.label}</a>
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
