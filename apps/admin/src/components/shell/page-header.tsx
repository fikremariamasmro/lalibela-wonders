"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ChevronRight, House } from "lucide-react";

export interface Crumb { label: string; href?: string }

/** BranaPay's breadcrumb: Admin › Tours & Travel › Tours. The last crumb is the page and isn't a link. */
export function Crumbs({ crumbs }: { crumbs: Crumb[] }) {
  const t = useTranslations("nav");
  const { locale } = useParams<{ locale: string }>();
  const link = "flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors hover:bg-[var(--muted)]";
  return (
    <nav aria-label={t("breadcrumb")} className="flex flex-wrap items-center gap-1.5" style={{ fontSize: 11 }}>
      <Link href={`/${locale}`} className={link} style={{ color: "var(--muted-foreground)", textDecoration: "none" }}>
        <House aria-hidden className="size-3" />{t("admin")}
      </Link>
      {crumbs.map((c, i) => (
        <span key={i} className="flex items-center gap-1.5">
          <ChevronRight aria-hidden className="size-3" style={{ color: "var(--border)" }} />
          {c.href && i < crumbs.length - 1
            ? <Link href={`/${locale}${c.href}`} className={link} style={{ color: "var(--muted-foreground)", textDecoration: "none" }}>{c.label}</Link>
            : <span aria-current="page" className="px-1.5 py-1" style={{ fontWeight: 600, color: "var(--foreground)" }}>{c.label}</span>}
        </span>
      ))}
    </nav>
  );
}

/**
 * The top of a page, as in BranaPay: the breadcrumb, then (when the page needs one) a short title with a line under
 * it and the page's main actions on the right. The top bar already names the page, so the title stays small.
 */
export function PageHeader({ crumbs, title, description, actions, badges }: {
  crumbs?: Crumb[]; title?: string; description?: string; actions?: ReactNode; badges?: ReactNode;
  /** @deprecated The breadcrumb replaces the back link. */
  back?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-4">
      {crumbs ? <Crumbs crumbs={crumbs} /> : null}
      {title || actions ? (
        <div className="flex flex-wrap items-end justify-between gap-3">
          {title ? (
            <div className="min-w-0">
              <h2 className="flex flex-wrap items-center gap-2" style={{ fontSize: 18, fontWeight: 700, margin: 0, color: "var(--foreground)", lineHeight: 1.3 }}>{title}{badges}</h2>
              {description ? <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "var(--muted-foreground)", maxWidth: 760, lineHeight: 1.5 }}>{description}</p> : null}
            </div>
          ) : <span />}
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
