"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Minus, Plus, ShoppingBag } from "lucide-react";
import type { Variant } from "@/lib/data";
import { Amount, CurrencyNote } from "./currency";
import { cart, MAX_EACH, useCart } from "./cart";

/** Choose the size or material, how many, and put it in the cart. Sold-out options can't be chosen. */
export function BuyBox({ locale, slug, title, image, variants }: { locale: string; slug: string; title: string; image: string | null; variants: Variant[] }) {
  const t = useTranslations("product");
  const lines = useCart();
  const firstFree = variants.find((v) => v.available > 0) ?? variants[0];
  const [chosen, setChosen] = useState(firstFree?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const v = variants.find((x) => x.id === chosen) ?? firstFree;
  if (!v) return null;
  const inCart = lines.find((l) => l.variantId === v.id)?.quantity ?? 0;
  const max = Math.max(0, Math.min(MAX_EACH, v.available) - inCart);
  const soldOut = v.available <= 0;

  function add() {
    if (!v || max <= 0) return;
    cart.add({ variantId: v.id, slug, title, option: v.option, priceCents: v.priceCents, weightGrams: v.weightGrams, available: v.available, quantity: Math.min(quantity, max), image });
    setQuantity(1);
  }

  return (
    <div className="lw-buy">
      <p className="lw-price lw-price-large"><strong><Amount cents={v.priceCents} /></strong></p>
      <CurrencyNote />
      {variants.length > 1 ? (
        <fieldset className="lw-variants">
          <legend>{t("choose")}</legend>
          <div>
            {variants.map((x) => (
              <label key={x.id} className={`lw-variant${x.id === v.id ? " is-on" : ""}${x.available <= 0 ? " is-out" : ""}`}>
                <input type="radio" name="variant" value={x.id} checked={x.id === v.id} disabled={x.available <= 0}
                  onChange={() => { setChosen(x.id); setQuantity(1); }} />
                <strong>{x.option ?? x.sku}</strong>
                <span>{x.available <= 0 ? t("soldOut") : <Amount cents={x.priceCents} />}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : v.option ? <p className="lw-variant-single"><span>{t("option")}</span><strong>{v.option}</strong></p> : null}

      {soldOut ? (
        <p className="lw-stock lw-stock-out">{t("soldOutLong")}</p>
      ) : (
        <>
          <div className="lw-buy-row">
            <div className="lw-counter">
              <span className="sr-only">{t("quantity")}</span>
              <div>
                <button type="button" aria-label={t("less")} disabled={quantity <= 1} onClick={() => setQuantity((q) => Math.max(1, q - 1))}><Minus size={16} /></button>
                <output aria-live="polite">{quantity}</output>
                <button type="button" aria-label={t("more")} disabled={quantity >= max} onClick={() => setQuantity((q) => Math.min(max, q + 1))}><Plus size={16} /></button>
              </div>
            </div>
            <button type="button" className="lw-cta lw-cta-brown lw-cta-grow" onClick={add} disabled={max <= 0}>
              <ShoppingBag size={18} aria-hidden="true" /> {t("add")}
            </button>
          </div>
          <p className="lw-stock">{v.available <= 3 ? t("fewLeft", { count: v.available }) : t("inStock")}</p>
          {max <= 0 && inCart > 0 ? <p className="lw-note">{t("allInCart")}</p> : null}
        </>
      )}
      {inCart > 0 ? (
        <p className="lw-added" role="status">
          <Check size={16} aria-hidden="true" /> {t("inCart", { count: inCart })}{" "}
          <Link href={`/${locale}/cart`}>{t("toCart")}</Link>
        </p>
      ) : null}
    </div>
  );
}
