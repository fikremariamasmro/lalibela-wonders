import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { JsonLd } from "./json-ld";

/** Visible breadcrumbs with their BreadcrumbList (docs/standards/seo-and-ai.md#page-checklist). */
export function Breadcrumbs({ items, origin }: { items: { label: string; href: string }[]; origin: string }) {
  return (
    <>
      <nav aria-label="Breadcrumb" className="lw-breadcrumbs">
        <ol>
          {items.map((item, i) => (
            <li key={item.href}>
              {i > 0 ? <ChevronRight size={14} aria-hidden="true" /> : null}
              {i < items.length - 1 ? <Link href={item.href}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}
            </li>
          ))}
        </ol>
      </nav>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "BreadcrumbList",
        itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: item.label, item: `${origin}${item.href}` })) }} />
    </>
  );
}
