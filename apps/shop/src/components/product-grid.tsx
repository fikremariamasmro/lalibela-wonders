"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { SearchSelect } from "@lalibela/ui";
import type { ProductCard as Card } from "@/lib/data";
import { ProductCard } from "./product-card";

const SORTS = ["featured", "price", "price-desc"] as const;
type Sort = (typeof SORTS)[number];

/** A list of pieces the visitor can sort; the order from the API (in stock and featured first) is the default. */
export function ProductGrid({ items, locale, showCategory = true }: { items: Card[]; locale: string; showCategory?: boolean }) {
  const t = useTranslations("products");
  const [sort, setSort] = useState<Sort>("featured");
  const shown = useMemo(() => {
    if (sort === "featured") return items;
    const price = (p: Card) => p.priceFromCents ?? Number.MAX_SAFE_INTEGER;
    return [...items].sort((a, b) => (sort === "price" ? price(a) - price(b) : price(b) - price(a)));
  }, [items, sort]);
  return (
    <div className="lw-product-list">
      <div className="lw-product-list-bar">
        <p className="lw-results">{t("count", { count: items.length })}</p>
        <div className="lw-sort">
          <span aria-hidden="true">{t("sortLabel")}</span>
          <SearchSelect className="lw-ss-mini" aria-label={t("sortLabel")} value={sort} searchable={false} size="public"
            onChange={(v) => { if (v) setSort(v as Sort); }} options={SORTS.map((s) => ({ value: s, label: t(`sort.${s}`) }))} />
        </div>
      </div>
      <div className="lw-product-grid">
        {shown.map((p, i) => <ProductCard key={p.slug} product={p} locale={locale} priority={i < 4} showCategory={showCategory} />)}
      </div>
    </div>
  );
}
