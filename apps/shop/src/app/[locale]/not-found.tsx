import Link from "next/link";

/** Shown for an address inside a language that has no page. */
export default function NotFound() {
  return (
    <section className="lw-hero">
      <div className="lw-container lw-hero-inner" style={{ gridTemplateColumns: "1fr" }}>
        <div>
          <span className="lw-hero-eyebrow">404</span>
          <h1>Page not found</h1>
          <p className="lw-hero-lead">Seite nicht gefunden · Page introuvable</p>
          <div className="lw-hero-actions"><Link className="lw-cta lw-cta-gold" href="/">Lalibela Wonders</Link></div>
        </div>
      </div>
    </section>
  );
}
