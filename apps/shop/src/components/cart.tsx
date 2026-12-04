"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { ShoppingBag } from "lucide-react";

/**
 * The cart lives in this browser only (docs/modules/shop/README.md: no customer accounts). It keeps what the visitor saw,
 * for showing; the server prices the order again from the catalogue at checkout.
 */
export interface CartLine {
  variantId: string; slug: string; title: string; option: string | null; priceCents: number; weightGrams: number;
  available: number; quantity: number; image: string | null;
}

const KEY = "lw-cart";
const EVENT = "lw-cart";
const MAX_LINES = 20;
export const MAX_EACH = 10;
const EMPTY: CartLine[] = [];

let lastRaw: string | null = null;
let lastValue: CartLine[] = EMPTY;

function read(): CartLine[] {
  const raw = localStorage.getItem(KEY);
  if (raw === lastRaw) return lastValue;
  lastRaw = raw;
  try {
    const parsed = raw ? (JSON.parse(raw) as CartLine[]) : [];
    lastValue = Array.isArray(parsed) ? parsed.filter((l) => l && typeof l.variantId === "string" && Number.isInteger(l.quantity) && l.quantity > 0) : EMPTY;
  } catch {
    lastValue = EMPTY;
  }
  return lastValue;
}

function write(lines: CartLine[]) {
  localStorage.setItem(KEY, JSON.stringify(lines.slice(0, MAX_LINES)));
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => { window.removeEventListener("storage", onChange); window.removeEventListener(EVENT, onChange); };
}

const limit = (line: CartLine, quantity: number) => Math.max(1, Math.min(quantity, MAX_EACH, Math.max(line.available, 1)));

export const cart = {
  add(line: CartLine) {
    const lines = [...read()];
    const at = lines.findIndex((l) => l.variantId === line.variantId);
    if (at >= 0) lines[at] = { ...line, quantity: limit(line, lines[at]!.quantity + line.quantity) };
    else lines.push({ ...line, quantity: limit(line, line.quantity) });
    write(lines);
  },
  set(variantId: string, quantity: number) {
    write(read().map((l) => (l.variantId === variantId ? { ...l, quantity: limit(l, quantity) } : l)));
  },
  remove(variantId: string) {
    write(read().filter((l) => l.variantId !== variantId));
  },
  clear() {
    write([]);
  },
};

/** The cart's lines; empty while the page is drawn on the server. */
export function useCart(): CartLine[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity, 0);
export const cartSubtotal = (lines: CartLine[]) => lines.reduce((n, l) => n + l.priceCents * l.quantity, 0);

/** The header's way to the cart, with how many pieces are in it. */
export function CartButton({ locale }: { locale: string }) {
  const t = useTranslations("cart");
  const count = cartCount(useCart());
  return (
    <Link href={`/${locale}/cart`} className="lw-cart-button" aria-label={t("open", { count })}>
      <ShoppingBag size={20} aria-hidden="true" />
      {count > 0 ? <span className="lw-cart-count" aria-hidden="true">{count}</span> : null}
    </Link>
  );
}
