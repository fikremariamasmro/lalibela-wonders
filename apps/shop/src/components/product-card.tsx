import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ProductCard as Card } from "@/lib/data";
import { Picture } from "./picture";
import { Amount } from "./currency";

/**
 * One piece in a list: photo (a second one on hover), kind, name, maker and price ("from" only when its options differ).
 * Sold-out pieces say so (most pieces are one of a kind, so "only 1 left" is said on the piece's own page, not on every card). `showCategory` is off inside a category, where it would repeat.
 */
export function ProductCard({ product: p, locale, priority = false, showCategory = true }: { product: Card; locale: string; priority?: boolean; showCategory?: boolean }) {
  const t = useTranslations("products");
  const range = p.priceToCents != null && p.priceFromCents != null && p.priceToCents > p.priceFromCents;
  return (
    <article className={`lw-product-card${p.inStock ? "" : " is-sold"}`}>
      <Link href={`/${locale}/products/${p.slug}`} className="lw-product-card-link">
        <span className={`lw-product-card-media${p.second ? " has-second" : ""}`}>
          <Picture image={p.cover} locale={locale} sizes="(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 280px" priority={priority} className="lw-fill" />
          {p.second ? <Picture image={p.second} locale={locale} sizes="(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 280px" className="lw-fill lw-product-card-second" /> : null}
          {!p.inStock ? <span className="lw-chip lw-chip-dark">{t("soldOut")}</span> : null}
        </span>
        <span className="lw-product-card-body">
          {showCategory && p.category ? <span className="lw-eyebrow-dark">{p.category.name}</span> : null}
          <span className="lw-product-card-title">{p.title}</span>
          {p.artisan ? <span className="lw-product-card-maker">{t("by", { name: p.artisan })}</span> : null}
          {p.priceFromCents != null ? (
            <span className="lw-product-card-price">
              {range ? t.rich("from", { price: () => <strong><Amount cents={p.priceFromCents!} /></strong> }) : <strong><Amount cents={p.priceFromCents} /></strong>}
            </span>
          ) : null}
        </span>
      </Link>
    </article>
  );
}
