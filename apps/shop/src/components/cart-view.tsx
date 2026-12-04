"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { Amount, CurrencyNote } from "./currency";
import { cart, cartCount, cartSubtotal, MAX_EACH, useCart } from "./cart";

/** What is in the cart: change how many, remove, and go to checkout. Shipping is worked out there, by country. */
export function CartView({ locale }: { locale: string }) {
  const t = useTranslations("cart");
  const lines = useCart();
  const home = `/${locale}`;
  if (lines.length === 0) {
    return (
      <div className="lw-empty">
        <ShoppingBag size={28} aria-hidden="true" />
        <p>{t("empty")}</p>
        <Link href={`${home}/products`} className="lw-cta lw-cta-brown">{t("browse")} <ArrowRight size={18} aria-hidden="true" /></Link>
      </div>
    );
  }
  return (
    <div className="lw-cart-layout">
      <ul className="lw-cart-lines">
        {lines.map((l) => {
          const max = Math.min(MAX_EACH, Math.max(1, l.available));
          return (
            <li key={l.variantId} className="lw-cart-line">
              <Link href={`${home}/products/${l.slug}`} className="lw-cart-thumb" tabIndex={-1} aria-hidden="true">
                {/* eslint-disable-next-line @next/next/no-img-element -- a stored 320px WebP from the media host, already sized */}
                {l.image ? <img src={l.image} alt="" width={96} height={96} loading="lazy" /> : null}
              </Link>
              <div className="lw-cart-line-main">
                <Link href={`${home}/products/${l.slug}`} className="lw-cart-line-title">{l.title}</Link>
                {l.option ? <span className="lw-cart-line-option">{l.option}</span> : null}
                <span className="lw-cart-line-each"><Amount cents={l.priceCents} /> {t("each")}</span>
              </div>
              <div className="lw-counter">
                <span className="sr-only">{t("quantityOf", { title: l.title })}</span>
                <div>
                  <button type="button" aria-label={t("less")} disabled={l.quantity <= 1} onClick={() => cart.set(l.variantId, l.quantity - 1)}><Minus size={16} /></button>
                  <output aria-live="polite">{l.quantity}</output>
                  <button type="button" aria-label={t("more")} disabled={l.quantity >= max} onClick={() => cart.set(l.variantId, l.quantity + 1)}><Plus size={16} /></button>
                </div>
              </div>
              <strong className="lw-cart-line-total"><Amount cents={l.priceCents * l.quantity} /></strong>
              <button type="button" className="lw-icon-button" aria-label={t("remove", { title: l.title })} onClick={() => cart.remove(l.variantId)}><Trash2 size={18} /></button>
            </li>
          );
        })}
      </ul>
      <aside className="lw-cart-summary">
        <h2>{t("summary")}</h2>
        <dl>
          <div><dt>{t("pieces", { count: cartCount(lines) })}</dt><dd><Amount cents={cartSubtotal(lines)} /></dd></div>
          <div><dt>{t("shipping")}</dt><dd>{t("shippingLater")}</dd></div>
        </dl>
        <Link href={`${home}/checkout`} className="lw-cta lw-cta-gold lw-cta-block">{t("checkout")} <ArrowRight size={18} aria-hidden="true" /></Link>
        <CurrencyNote />
        <p className="lw-note">{t("payNote")}</p>
      </aside>
    </div>
  );
}
