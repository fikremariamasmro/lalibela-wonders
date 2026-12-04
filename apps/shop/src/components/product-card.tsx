import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ProductCard as Card } from "@/lib/data";
import { Picture } from "./picture";
import { Amount } from "./currency";

/** One piece in a list: photo, kind, name, maker and the lowest price; sold-out pieces say so. */
export function ProductCard({ product: p, locale, priority = false }: { product: Card; locale: string; priority?: boolean }) {
  const t = useTranslations("products");
  return (
    <article className="lw-product-card">
      <Link href={`/${locale}/products/${p.slug}`} className="lw-product-card-link">
        <span className="lw-product-card-media">
          <Picture image={p.cover} locale={locale} sizes="(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 280px" priority={priority} className="lw-fill" />
          {!p.inStock ? <span className="lw-chip lw-chip-dark">{t("soldOut")}</span> : null}
        </span>
        <span className="lw-product-card-body">
          {p.category ? <span className="lw-eyebrow-dark">{p.category.name}</span> : null}
          <span className="lw-product-card-title">{p.title}</span>
          {p.artisan ? <span className="lw-product-card-maker">{t("by", { name: p.artisan })}</span> : null}
          {p.priceFromCents != null ? (
            <span className="lw-product-card-price">{t.rich("from", { price: () => <strong><Amount cents={p.priceFromCents!} /></strong> })}</span>
          ) : null}
        </span>
      </Link>
    </article>
  );
}
