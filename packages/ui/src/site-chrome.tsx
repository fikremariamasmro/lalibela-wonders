import { BookOpen, Camera, Church, Film, Gem, Hand, Mountain, Shirt, Sparkles, Users, type LucideIcon } from "lucide-react";
import { BrandMark } from "./brand/brand-mark";

export interface ChromeLink {
  href: string;
  label: string;
  current?: boolean;
}

/**
 * The header every public app shares: the logo and the three divisions, so tours, shop and stories
 * read as one site (ADR 0003). Links are plain anchors: cross-app links are absolute.
 */
export function SiteHeader({ brandHref, brandLabel, links, skipLabel }: { brandHref: string; brandLabel: string; links: ChromeLink[]; skipLabel: string }) {
  return (
    <header className="lw-site-header">
      <a className="lw-skip" href="#main">{skipLabel}</a>
      <div className="lw-container lw-site-header-inner">
        <a className="lw-site-brand" href={brandHref} aria-label={brandLabel}>
          <BrandMark size={44} title="" />
          <span className="lw-site-brand-name">Lalibela <span>Wonders</span></span>
        </a>
        <nav aria-label={brandLabel} className="lw-site-nav">
          <ul>
            {links.map((link) => (
              <li key={link.href}><a href={link.href} aria-current={link.current ? "page" : undefined}>{link.label}</a></li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter({ links, note, tagline }: { links: ChromeLink[]; note: string; tagline?: string }) {
  return (
    <footer className="lw-site-footer">
      <div className="lw-container">
        <div className="lw-site-footer-top">
          <div>
            <span className="lw-site-brand"><BrandMark size={48} title="" /><span className="lw-site-brand-name">Lalibela <span>Wonders</span></span></span>
            {tagline ? <p>{tagline}</p> : null}
          </div>
          <nav aria-label="Lalibela Wonders">
            <ul>{links.map((link) => <li key={link.href}><a href={link.href}>{link.label}</a></li>)}</ul>
          </nav>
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
          </div>
          <div className="lw-hero-art" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element -- the brand roundel, a fixed local asset */}
            <img src="/brand/logo-256.png" alt="" width={256} height={256} />
          </div>
        </div>
      </section>
      <section className="lw-band lw-band-sand">
        <div className="lw-container">
          <div className="lw-band-head"><h2>{home.featuresTitle}</h2><p>{home.featuresLead}</p></div>
          <div className="lw-cards">
            {home.features.map((f) => {
              const Icon = ICONS[f.icon] ?? Sparkles;
              return (
                <article key={f.title} className="lw-card-feature">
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
