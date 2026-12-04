"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { SearchSelect } from "@lalibela/ui";

/** Display rates: how many of each currency one US dollar buys (docs/modules/payments/domain-model.md#display-rates). */
export type Rates = Record<string, number>;
const SHOWN = ["USD", "EUR", "GBP", "ETB"] as const;
const KEY = "lw-currency";
const EVENT = "lw-currency";

interface Currency { code: string; rates: Rates; locale: string }
const Context = createContext<Currency>({ code: "USD", rates: { USD: 1 }, locale: "en" });

/** German and French visitors see euros first; everyone else US dollars. The visitor's own choice wins. */
const defaultFor = (locale: string) => (locale === "de" || locale === "fr" ? "EUR" : "USD");

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => { window.removeEventListener("storage", onChange); window.removeEventListener(EVENT, onChange); };
}

export function CurrencyProvider({ rates, locale, children }: { rates: Rates; locale: string; children: ReactNode }) {
  const fallback = defaultFor(locale);
  const chosen = useSyncExternalStore(subscribe, () => localStorage.getItem(KEY), () => null);
  const wanted = chosen ?? fallback;
  const code = wanted === "USD" || rates[wanted] ? wanted : "USD";
  return <Context.Provider value={{ code, rates, locale }}>{children}</Context.Provider>;
}

export const useCurrency = () => useContext(Context);

export function format(usdCents: number, code: string, rates: Rates, locale: string) {
  const value = (usdCents / 100) * (code === "USD" ? 1 : rates[code] ?? 1);
  // Converted prices are rounded: they are a guide, not what is charged.
  const rounded = code === "USD" ? value : code === "ETB" ? Math.round(value / 100) * 100 : Math.round(value / 5) * 5;
  return new Intl.NumberFormat(locale, { style: "currency", currency: code, maximumFractionDigits: 0, currencyDisplay: code === "ETB" ? "code" : "symbol" }).format(rounded);
}

/** A price stored in US dollars, shown in the visitor's currency; the dollar price in the tooltip. */
export function Amount({ cents }: { cents: number }) {
  const { code, rates, locale } = useCurrency();
  const usd = format(cents, "USD", rates, locale);
  if (code === "USD") return <>{usd}</>;
  return <span title={usd} className="lw-amount-converted">≈ {format(cents, code, rates, locale)}</span>;
}

/** Under converted prices: what is actually charged. */
export function CurrencyNote() {
  const { code } = useCurrency();
  const t = useTranslations("currency");
  return code === "USD" ? null : <p className="lw-note lw-currency-note">{t("note")}</p>;
}

/** The header's currency choice, remembered on this device. Hidden until the rates are known. */
export function CurrencyPicker() {
  const { code, rates } = useCurrency();
  const t = useTranslations("currency");
  const available = SHOWN.filter((c) => c === "USD" || rates[c]);
  if (available.length < 2) return null;
  return (
    <SearchSelect className="lw-ss-mini lw-currency-picker" aria-label={t("label")} value={code} searchable={false} size="public"
      onChange={(c) => { if (!c) return; localStorage.setItem(KEY, c); window.dispatchEvent(new Event(EVENT)); }}
      options={available.map((c) => ({ value: c, label: c, hint: t(`name.${c}`) }))} />
  );
}
