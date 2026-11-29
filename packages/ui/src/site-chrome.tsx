export interface ChromeLink {
  href: string;
  label: string;
  current?: boolean;
}

/**
 * The header every public app shares: the brand, the three divisions and WhatsApp, so tours, shop
 * and stories read as one site (ADR 0003). Links are plain anchors: cross-app links are absolute.
 */
export function SiteHeader({ brandHref, brandLabel, links, skipLabel }: { brandHref: string; brandLabel: string; links: ChromeLink[]; skipLabel: string }) {
  return (
    <header className="lw-header">
      <a className="lw-skip" href="#main">{skipLabel}</a>
      <a className="lw-brand" href={brandHref}>{brandLabel}</a>
      <nav aria-label={brandLabel}>
        <ul>
          {links.map((link) => (
            <li key={link.href}>
              <a href={link.href} aria-current={link.current ? "page" : undefined}>{link.label}</a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}

export function SiteFooter({ links, note }: { links: ChromeLink[]; note: string }) {
  return (
    <footer className="lw-footer">
      <ul>
        {links.map((link) => (
          <li key={link.href}><a href={link.href}>{link.label}</a></li>
        ))}
      </ul>
      <p>{note}</p>
    </footer>
  );
}
