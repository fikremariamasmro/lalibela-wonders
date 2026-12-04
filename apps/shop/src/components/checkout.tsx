"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, Lock, ShoppingBag } from "lucide-react";
import { Amount, CurrencyNote } from "./currency";
import { cart, cartCount, cartSubtotal, useCart } from "./cart";
import { CountrySelect } from "./country-select";
import { Turnstile } from "./turnstile";

interface ShippingOption { method: string; priceCents: number; daysMin: number; daysMax: number }
interface Quote { subtotalCents: number; weightGrams: number; options: ShippingOption[]; countries: string[] }
interface Envelope<T> { success: boolean; message: string; code?: string | null; data?: T; errors?: Record<string, string[]> }

async function post<T>(url: string, body: unknown): Promise<{ status: number; body: Envelope<T> }> {
  try {
    const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const text = await response.text();
    return { status: response.status, body: text ? (JSON.parse(text) as Envelope<T>) : { success: response.ok, message: "" } };
  } catch {
    return { status: 0, body: { success: false, message: "", code: "network" } };
  }
}

const FIELD_ERRORS = ["name", "email", "phone", "address.name", "address.line1", "address.line2", "address.city", "address.region", "address.postalCode",
  "address.country", "method", "giftMessage", "note", "consent", "lines", "turnstile"] as const;

/**
 * Guest checkout (docs/modules/shop/workflows.md#checkout): who it's for, where it goes, how it's sent. The server prices the
 * order again; payment instructions follow by email and on the order page. Nothing is charged here.
 */
export function Checkout({ locale }: { locale: string }) {
  const t = useTranslations("checkout");
  const router = useRouter();
  const id = useId();
  const lines = useCart();
  const [f, setF] = useState({ name: "", email: "", phone: "", recipient: "", line1: "", line2: "", city: "", region: "", postalCode: "", country: "",
    method: "", giftMessage: "", note: "", website: "" });
  const [forSomeoneElse, setForSomeoneElse] = useState(false);
  const [consent, setConsent] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<"checkFields" | "changed" | "tooMany" | "failed" | null>(null);
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const onToken = useCallback((value: string | null) => setToken(value), []);
  // Editing a field clears its message from the last send.
  const errorKey: Partial<Record<keyof typeof f, string>> = { recipient: "address.name", line1: "address.line1", line2: "address.line2", city: "address.city",
    region: "address.region", postalCode: "address.postalCode", country: "address.country" };
  const clear = (key: string) => setErrors((e) => (key in e ? Object.fromEntries(Object.entries(e).filter(([k]) => k !== key)) : e));
  const set = (key: keyof typeof f) => (value: string) => { setF((s) => ({ ...s, [key]: value })); clear(errorKey[key] ?? key); };
  const cartKey = lines.map((l) => `${l.variantId}:${l.quantity}`).join(",");

  // The server's prices and the ways to send it, again whenever the cart or the country changes.
  useEffect(() => {
    if (!cartKey) return;
    let stale = false;
    const body = { country: f.country || null, lines: cartKey.split(",").map((x) => { const [variantId, q] = x.split(":"); return { variantId, quantity: Number(q) }; }) };
    void post<Quote>("/api/quote", body).then((r) => {
      if (stale || !r.body.data) return;
      const q = r.body.data;
      setQuote(q);
      setF((s) => ({ ...s, method: q.options.some((o) => o.method === s.method) ? s.method : q.options[0]?.method ?? "" }));
    });
    return () => { stale = true; };
  }, [cartKey, f.country]);

  if (lines.length === 0) {
    return (
      <div className="lw-empty">
        <ShoppingBag size={28} aria-hidden="true" />
        <p>{t("emptyCart")}</p>
        <Link href={`/${locale}/products`} className="lw-cta lw-cta-brown">{t("browse")} <ArrowRight size={18} aria-hidden="true" /></Link>
      </div>
    );
  }

  const option = quote?.options.find((o) => o.method === f.method) ?? null;
  const subtotal = quote?.subtotalCents ?? cartSubtotal(lines);
  const pricesChanged = quote != null && quote.subtotalCents !== cartSubtotal(lines);
  const noShipping = f.country !== "" && quote != null && quote.options.length === 0;
  const err = (key: string) => errors[key];
  const field = (key: string) => ({ "aria-invalid": err(key) ? true : undefined, "aria-describedby": err(key) ? `${id}-${key}-error` : undefined });
  const errorText = (key: string) => (err(key) ? <small id={`${id}-${key}-error`} className="lw-field-error">{err(key)}</small> : null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const local: Record<string, string> = {};
    if (!f.name.trim()) local.name = t("error.name");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) local.email = t("error.email");
    if (f.phone && !/^\+?[\d\s]{6,20}$/.test(f.phone.trim())) local.phone = t("error.phone");
    if (forSomeoneElse && !f.recipient.trim()) local["address.name"] = t("error.address.name");
    if (!f.line1.trim()) local["address.line1"] = t("error.address.line1");
    if (!f.city.trim()) local["address.city"] = t("error.address.city");
    if (!f.country) local["address.country"] = t("error.address.country");
    if (f.country && !f.method) local.method = t("error.method");
    if (!consent) local.consent = t("error.consent");
    setErrors(local);
    if (Object.keys(local).length > 0) { setFailure("checkFields"); return; }

    setBusy(true);
    setFailure(null);
    const result = await post<{ reference: string; trackingToken: string }>("/api/order", {
      locale, name: f.name, email: f.email, phone: f.phone, method: f.method, giftMessage: f.giftMessage, note: f.note, website: f.website, turnstile: token, consent,
      address: { name: forSomeoneElse ? f.recipient : f.name, line1: f.line1, line2: f.line2, city: f.city, region: f.region, postalCode: f.postalCode, country: f.country },
      lines: lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
    });
    if (result.body.success && result.body.data) {
      cart.clear();
      router.push(`/${locale}/order/${result.body.data.trackingToken}?placed=1`);
      return;
    }
    setBusy(false);
    setResetKey((k) => k + 1);
    if (result.status === 400 && result.body.errors) {
      const mapped: Record<string, string> = {};
      for (const key of Object.keys(result.body.errors)) mapped[key] = (FIELD_ERRORS as readonly string[]).includes(key) ? t(`error.${key}`) : result.body.errors[key]![0]!;
      setErrors(mapped);
      setFailure("checkFields");
    } else if (result.status === 409) setFailure("changed");
    else if (result.status === 429) setFailure("tooMany");
    else setFailure("failed");
  }

  return (
    <form className="lw-checkout" method="post" noValidate onSubmit={submit}>
      <div className="lw-checkout-main">
        {failure && (failure !== "checkFields" || Object.keys(errors).length > 0) ? <p className="lw-enquiry-alert" role="alert">{t(failure)}{failure === "changed" ? <> <Link href={`/${locale}/cart`}>{t("toCart")}</Link></> : null}</p> : null}

        <fieldset className="lw-checkout-step">
          <legend><span className="lw-builder-dot">1</span>{t("you")}</legend>
          <div className="lw-enquiry-grid">
            <div className="lw-field">
              <label htmlFor={`${id}-name`}>{t("name")}</label>
              <input id={`${id}-name`} name="name" autoComplete="name" value={f.name} onChange={(e) => set("name")(e.target.value)} placeholder={t("namePlaceholder")} maxLength={120} {...field("name")} />
              {errorText("name")}
            </div>
            <div className="lw-field">
              <label htmlFor={`${id}-email`}>{t("email")}</label>
              <input id={`${id}-email`} name="email" type="email" autoComplete="email" value={f.email} onChange={(e) => set("email")(e.target.value)} placeholder={t("emailPlaceholder")} maxLength={200} {...field("email")} />
              {errorText("email") ?? <small>{t("emailHint")}</small>}
            </div>
            <div className="lw-field">
              <label htmlFor={`${id}-phone`}>{t("phone")}</label>
              <input id={`${id}-phone`} name="phone" type="tel" autoComplete="tel" value={f.phone} onChange={(e) => set("phone")(e.target.value)} placeholder={t("phonePlaceholder")} maxLength={20} {...field("phone")} />
              {errorText("phone") ?? <small>{t("phoneHint")}</small>}
            </div>
          </div>
        </fieldset>

        <fieldset className="lw-checkout-step">
          <legend><span className="lw-builder-dot">2</span>{t("where")}</legend>
          <label className="lw-check">
            <input type="checkbox" checked={forSomeoneElse} onChange={(e) => { setForSomeoneElse(e.target.checked); clear("address.name"); }} />
            <span>{t("someoneElse")}</span>
          </label>
          <div className="lw-enquiry-grid">
            {forSomeoneElse ? (
              <div className="lw-field">
                <label htmlFor={`${id}-recipient`}>{t("recipient")}</label>
                <input id={`${id}-recipient`} name="address.name" autoComplete="shipping name" value={f.recipient} onChange={(e) => set("recipient")(e.target.value)} placeholder={t("recipientPlaceholder")} maxLength={120} {...field("address.name")} />
                {errorText("address.name")}
              </div>
            ) : null}
            <div className="lw-field">
              <label htmlFor={`${id}-country`}>{t("country")}</label>
              <CountrySelect id={`${id}-country`} locale={locale} value={f.country} onChange={set("country")} invalid={!!err("address.country")} only={quote?.countries ?? null} />
              {errorText("address.country") ?? (noShipping ? <small className="lw-field-error">{t("noShipping")}</small> : null)}
            </div>
            <div className="lw-field lw-field-wide">
              <label htmlFor={`${id}-line1`}>{t("line1")}</label>
              <input id={`${id}-line1`} name="address.line1" autoComplete="shipping address-line1" value={f.line1} onChange={(e) => set("line1")(e.target.value)} placeholder={t("line1Placeholder")} maxLength={120} {...field("address.line1")} />
              {errorText("address.line1")}
            </div>
            <div className="lw-field lw-field-wide">
              <label htmlFor={`${id}-line2`}>{t("line2")}</label>
              <input id={`${id}-line2`} name="address.line2" autoComplete="shipping address-line2" value={f.line2} onChange={(e) => set("line2")(e.target.value)} placeholder={t("line2Placeholder")} maxLength={120} {...field("address.line2")} />
              {errorText("address.line2")}
            </div>
            <div className="lw-field">
              <label htmlFor={`${id}-postal`}>{t("postalCode")}</label>
              <input id={`${id}-postal`} name="address.postalCode" autoComplete="shipping postal-code" value={f.postalCode} onChange={(e) => set("postalCode")(e.target.value)} placeholder={t("postalPlaceholder")} maxLength={20} {...field("address.postalCode")} />
              {errorText("address.postalCode")}
            </div>
            <div className="lw-field">
              <label htmlFor={`${id}-city`}>{t("city")}</label>
              <input id={`${id}-city`} name="address.city" autoComplete="shipping address-level2" value={f.city} onChange={(e) => set("city")(e.target.value)} placeholder={t("cityPlaceholder")} maxLength={80} {...field("address.city")} />
              {errorText("address.city")}
            </div>
            <div className="lw-field">
              <label htmlFor={`${id}-region`}>{t("region")}</label>
              <input id={`${id}-region`} name="address.region" autoComplete="shipping address-level1" value={f.region} onChange={(e) => set("region")(e.target.value)} placeholder={t("regionPlaceholder")} maxLength={80} {...field("address.region")} />
              {errorText("address.region")}
            </div>
          </div>
        </fieldset>

        <fieldset className="lw-checkout-step">
          <legend><span className="lw-builder-dot">3</span>{t("how")}</legend>
          {!f.country ? <p className="lw-note">{t("chooseCountryFirst")}</p> : quote?.options.length ? (
            <div className="lw-choices" role="radiogroup" aria-label={t("how")}>
              {quote.options.map((o) => (
                <label key={o.method} className={`lw-choice${o.method === f.method ? " is-on" : ""}`}>
                  <input type="radio" name="method" value={o.method} checked={o.method === f.method} onChange={() => set("method")(o.method)} />
                  <strong>{t(`method.${o.method}`)} · <Amount cents={o.priceCents} /></strong>
                  <span>{t("days", { min: o.daysMin, max: o.daysMax })}</span>
                </label>
              ))}
            </div>
          ) : noShipping ? <p className="lw-note">{t("noShippingLong")}</p> : null}
          {errorText("method")}
          <div className="lw-enquiry-grid">
            <div className="lw-field">
              <label htmlFor={`${id}-gift`}>{t("giftMessage")}</label>
              <textarea id={`${id}-gift`} name="giftMessage" rows={3} value={f.giftMessage} onChange={(e) => set("giftMessage")(e.target.value)} placeholder={t("giftPlaceholder")} maxLength={300} {...field("giftMessage")} />
              {errorText("giftMessage") ?? <small>{t("giftHint")}</small>}
            </div>
            <div className="lw-field">
              <label htmlFor={`${id}-note`}>{t("note")}</label>
              <textarea id={`${id}-note`} name="note" rows={3} value={f.note} onChange={(e) => set("note")(e.target.value)} placeholder={t("notePlaceholder")} maxLength={1000} {...field("note")} />
              {errorText("note")}
            </div>
          </div>
        </fieldset>

        <div className="lw-hp" aria-hidden="true">
          <label htmlFor={`${id}-website`}>Website</label>
          <input id={`${id}-website`} name="website" tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => set("website")(e.target.value)} placeholder="https://" />
        </div>
        <label className="lw-check">
          <input type="checkbox" name="consent" checked={consent} onChange={(e) => { setConsent(e.target.checked); clear("consent"); }} {...field("consent")} />
          <span>{t("consent")}</span>
        </label>
        {errorText("consent")}
        <Turnstile locale={locale} onToken={onToken} resetKey={resetKey} />
        {errorText("turnstile")}
      </div>

      <aside className="lw-cart-summary lw-checkout-summary">
        <h2>{t("summary")}</h2>
        <ul className="lw-summary-lines">
          {lines.map((l) => (
            <li key={l.variantId}>
              <span>{l.quantity} × {l.title}{l.option ? <small>{l.option}</small> : null}</span>
              <Amount cents={l.priceCents * l.quantity} />
            </li>
          ))}
        </ul>
        <dl>
          <div><dt>{t("subtotal", { count: cartCount(lines) })}</dt><dd><Amount cents={subtotal} /></dd></div>
          <div><dt>{t("shipping")}</dt><dd>{option ? <Amount cents={option.priceCents} /> : t("shippingTbd")}</dd></div>
          <div className="lw-summary-total"><dt>{t("total")}</dt><dd><Amount cents={subtotal + (option?.priceCents ?? 0)} /></dd></div>
        </dl>
        {pricesChanged ? <p className="lw-note">{t("pricesChanged")}</p> : null}
        <button type="submit" className="lw-cta lw-cta-gold lw-cta-block" disabled={busy || noShipping}>
          <Lock size={16} aria-hidden="true" /> {busy ? t("placing") : t("place")}
        </button>
        <CurrencyNote />
        <p className="lw-note">{t("payNote")}</p>
      </aside>
    </form>
  );
}
