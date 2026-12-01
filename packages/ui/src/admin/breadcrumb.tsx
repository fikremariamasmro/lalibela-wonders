"use client";

interface Crumb {
  label: string;
  href?: string;
  /** Goes back up to this page. */
  onClick?: () => void;
}

const HomeIcon = () => (
  <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
    <path d="M1.5 5.5L6.5 1.5L11.5 5.5V11.5H8.5V8H4.5V11.5H1.5V5.5Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
  </svg>
);

const ChevronIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
    <path d="M4.5 2.5L7.5 6L4.5 9.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Ported from the Figma design (Breadcrumb.tsx), decoupled from that mockup's ModuleId enum —
 * `home` (label + click handler, e.g. navigate to /dashboard) and `crumbs` are supplied by the
 * caller so this works with real app routing (next-intl's Link/router) instead.
 */
export function Breadcrumb({
  home,
  crumbs,
}: {
  home: { label: string; onClick?: () => void };
  crumbs: Crumb[];
}) {
  return (
    <div className="flex items-center gap-2 mb-5 flex-wrap">
      <nav className="flex items-center gap-1.5" aria-label="Breadcrumb">
        <button
          onClick={home.onClick}
          className="flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors"
          style={{ color: "var(--muted-foreground)", fontSize: 11 }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "var(--muted)")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
        >
          <HomeIcon />
          <span>{home.label}</span>
        </button>

        {crumbs.map((crumb, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <span style={{ color: "var(--border)" }}>
              <ChevronIcon />
            </span>
            {crumb.onClick
              ? <button type="button" onClick={crumb.onClick} className="rounded-md px-1.5 py-1 underline-offset-2 hover:underline"
                  style={{ fontSize: 11, color: "var(--muted-foreground)" }}>{crumb.label}</button>
              : <span style={{ fontSize: 11, fontWeight: 600, color: "var(--foreground)" }}>{crumb.label}</span>}
          </div>
        ))}
      </nav>
    </div>
  );
}
