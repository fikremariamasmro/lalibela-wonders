"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, BadgeCheck, Clock, Gift, Lock, MapPin, MessageSquarePlus, Package, ShoppingBag, Truck, UserRound, Zap } from "lucide-react";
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
const METHOD_ICON: Record<string, typeof Truck> = { standard: Truck, express: Zap };

/** A numbered part of the form, with its heading and a line saying what it's for. */
function Step({ n, icon, title, lead, children }: { n: number; icon: ReactNode; title: string; lead?: string; children: ReactNode }) {
  return (
    <fieldset className="lw-co-step">
      <legend className="lw-co-step-head">
        <span className="lw-co-step-n" aria-hidden="true">{n}</span>
        <span><span className="lw-co-step-title">{icon}{title}</span>{lead ? <span className="lw-co-step-lead">{lead}</span> : null}</span>
      </legend>
      {children}
    </fieldset>
  );
}

/**
 * Guest checkout (docs/modules/shop/workflows.md#checkout): who it's for, where it goes, how it's sent. Any country can
 * order (a rest-of-the-world zone always exists). The server prices the order again; payment details follow by email.
 */
export function Checkout({ locale }: { locale: string }) {
  const t = useTranslations("checkout");
  const router = useRouter();
  const id = useId();
  const lines = useCart();
  const [f, setF] = useState({ name: "", email: "", phone: "", recipient: "", line1: "", line2: "", city: "", region: "", postalCode: "", country: "",
    method: "", giftMessage: "", note: "", website: "" });
  const [forSomeoneElse, setForSomeoneElse] = useState(false);
  const [withNote, setWithNote] = useState(false);
  const [consent, setConsent] = useState(false);
  const [quoted, setQuoted] = useState<{ key: string; quote: Quote } | null>(null);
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
      setQuoted({ key: `${cartKey}|${f.country}`, quote: q });
      setF((s) => ({ ...s, method: q.options.some((o) => o.method === s.method) ? s.method : q.options[0]?.method ?? "" }));
    });
    return () => { stale = true; };
  }, [cartKey, f.country]);

  // After a refused send, bring the first field with a message into view.
  useEffect(() => {
    const first = document.querySelector<HTMLElement>(".lw-checkout [aria-invalid='true']");
    if (first) { first.scrollIntoView({ behavior: "smooth", block: "center" }); first.focus({ preventScroll: true }); }
  }, [resetKey, failure]);

  if (lines.length === 0) {
    return (
      <div className="lw-empty">
        <ShoppingBag size={28} aria-hidden="true" />
        <p>{t("emptyCart")}</p>
        <Link href={`/${locale}/products`} className="lw-cta lw-cta-brown">{t("browse")} <ArrowRight size={18} aria-hidden="true" /></Link>
      </div>
    );
  }

  const quote = quoted?.quote ?? null;
  // The quote on screen is for an earlier cart or country until the new one arrives.
  const quoting = quoted?.key !== `${cartKey}|${f.country}`;
  const option = quote?.options.find((o) => o.method === f.method) ?? null;
  const subtotal = quote?.subtotalCents ?? cartSubtotal(lines);
  const pricesChanged = quote != null && quote.subtotalCents !== cartSubtotal(lines);
  // Every country has a zone; no option then means the parcel is heavier than any rate takes.
  const tooHeavy = f.country !== "" && !quoting && quote != null && quote.options.length === 0;
  const err = (key: string) => errors[key];
  const field = (key: string) => ({ "aria-invalid": err(key) ? true : undefined, "aria-describedby": err(key) ? `${id}-${key}-error` : undefined });
  const errorText = (key: string) => (err(key) ? <small id={`${id}-${key}-error`} className="lw-field-error">{err(key)}</small> : null);
  const input = (key: keyof typeof f, apiKey: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement>, className = "", hint?: string) => (
    <div className={`lw-field ${className}`}>
      <label htmlFor={`${id}-${key}`}>{label}</label>
      <input id={`${id}-${key}`} name={apiKey} value={f[key]} onChange={(e) => set(key)(e.target.value)} {...props} {...field(apiKey)} />
      {errorText(apiKey) ?? (hint ? <small>{hint}</small> : null)}
    </div>
  );

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const local: Record<string, string> = {};
    if (!f.name.trim()) local.name = t("error.name");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) local.email = t("error.email");
    if (f.phone && !/^\+?[\d\s]{6,20}$/.test(f.phone.trim())) local.phone = t("error.phone");
    if (!f.country) local["address.country"] = t("error.address.country");
    if (forSomeoneElse && !f.recipient.trim()) local["address.name"] = t("error.address.name");
    if (!f.line1.trim()) local["address.line1"] = t("error.address.line1");
    if (!f.city.trim()) local["address.city"] = t("error.address.city");
    if (f.country && !f.method && !tooHeavy) local.method = t("error.method");
    if (!consent) local.consent = t("error.consent");
    setErrors(local);
    if (Object.keys(local).length > 0) { setFailure("checkFields"); setResetKey((k) => k + 1); return; }

    setBusy(true);
    setFailure(null);
    const result = await post<{ reference: string; trackingToken: string }>("/api/order", {
      locale, name: f.name, email: f.email, phone: f.phone, method: f.method, giftMessage: forSomeoneElse ? f.giftMessage : "", note: withNote ? f.note : "",
      website: f.website, turnstile: token, consent,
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

  const showFailure = failure && (failure !== "checkFields" || Object.keys(errors).length > 0);

  return (
    <form className="lw-checkout" method="post" noValidate onSubmit={submit}>
      <div className="lw-checkout-main">
        {showFailure ? (
          <p className="lw-enquiry-alert" role="alert">
            {t(failure)}{failure === "changed" ? <> <Link href={`/${locale}/cart`}>{t("toCart")}</Link></> : null}
          </p>
        ) : null}

        <Step n={1} icon={<UserRound size={20} aria-hidden="true" />} title={t("you")} lead={t("youLead")}>
          <div className="lw-co-grid">
            {input("name", "name", t("name"), { autoComplete: "name", placeholder: t("namePlaceholder"), maxLength: 120 }, "lw-span-6")}
            {input("email", "email", t("email"), { type: "email", autoComplete: "email", inputMode: "email", placeholder: t("emailPlaceholder"), maxLength: 200 }, "lw-span-3", t("emailHint"))}
            {input("phone", "phone", t("phone"), { type: "tel", autoComplete: "tel", inputMode: "tel", placeholder: t("phonePlaceholder"), maxLength: 20 }, "lw-span-3", t("phoneHint"))}
          </div>
        </Step>

        <Step n={2} icon={<MapPin size={20} aria-hidden="true" />} title={t("where")} lead={t("whereLead")}>
          <div className="lw-co-grid">
            <div className="lw-field lw-span-6">
              <label htmlFor={`${id}-country`}>{t("country")}</label>
              <CountrySelect id={`${id}-country`} locale={locale} value={f.country} onChange={set("country")} invalid={!!err("address.country")} />
              {errorText("address.country")}
            </div>
            {input("line1", "address.line1", t("line1"), { autoComplete: "shipping address-line1", placeholder: t("line1Placeholder"), maxLength: 120 }, "lw-span-4")}
            {input("line2", "address.line2", t("line2"), { autoComplete: "shipping address-line2", placeholder: t("line2Placeholder"), maxLength: 120 }, "lw-span-2")}
            {input("postalCode", "address.postalCode", t("postalCode"), { autoComplete: "shipping postal-code", placeholder: t("postalPlaceholder"), maxLength: 20 }, "lw-span-2")}
            {input("city", "address.city", t("city"), { autoComplete: "shipping address-level2", placeholder: t("cityPlaceholder"), maxLength: 80 }, "lw-span-2")}
            {input("region", "address.region", t("region"), { autoComplete: "shipping address-level1", placeholder: t("regionPlaceholder"), maxLength: 80 }, "lw-span-2")}
          </div>
          <div className={`lw-co-toggle${forSomeoneElse ? " is-open" : ""}`}>
            <label className="lw-check">
              <input type="checkbox" checked={forSomeoneElse} onChange={(e) => { setForSomeoneElse(e.target.checked); clear("address.name"); }} />
              <span><Gift size={16} aria-hidden="true" /> <strong>{t("someoneElse")}</strong> {t("someoneElseHint")}</span>
            </label>
            {forSomeoneElse ? (
              <div className="lw-co-grid">
                {input("recipient", "address.name", t("recipient"), { autoComplete: "shipping name", placeholder: t("recipientPlaceholder"), maxLength: 120 }, "lw-span-6")}
                <div className="lw-field lw-span-6">
                  <label htmlFor={`${id}-gift`}>{t("giftMessage")}</label>
                  <textarea id={`${id}-gift`} name="giftMessage" rows={3} value={f.giftMessage} onChange={(e) => set("giftMessage")(e.target.value)} placeholder={t("giftPlaceholder")} maxLength={300} {...field("giftMessage")} />
                  {errorText("giftMessage") ?? <small>{t("giftHint", { left: 300 - f.giftMessage.length })}</small>}
                </div>
              </div>
            ) : null}
          </div>
        </Step>

        <Step n={3} icon={<Package size={20} aria-hidden="true" />} title={t("how")} lead={f.country ? t("howLead") : t("chooseCountryFirst")}>
          {!f.country ? (
            <div className="lw-co-methods">
              {["standard", "express"].map((m) => {
                const Icon = METHOD_ICON[m]!;
                return <div key={m} className="lw-co-method is-waiting" aria-hidden="true"><Icon size={22} /><span><strong>{t(`method.${m}`)}</strong><span>{t("pickCountry")}</span></span></div>;
              })}
            </div>
          ) : tooHeavy ? (
            <p className="lw-co-notice">{t("tooHeavy")}</p>
          ) : (
            <div className="lw-co-methods" role="radiogroup" aria-label={t("how")} aria-busy={quoting}>
              {(quote?.options ?? []).map((o) => {
                const Icon = METHOD_ICON[o.method] ?? Truck;
                return (
                  <label key={o.method} className={`lw-co-method${o.method === f.method ? " is-on" : ""}`}>
                    <input type="radio" name="method" value={o.method} checked={o.method === f.method} onChange={() => set("method")(o.method)} />
                    <Icon size={22} aria-hidden="true" />
                    <span><strong>{t(`method.${o.method}`)}</strong><span>{t("days", { min: o.daysMin, max: o.daysMax })}</span></span>
                    <span className="lw-co-method-price"><Amount cents={o.priceCents} /></span>
                  </label>
                );
              })}
            </div>
          )}
          {errorText("method")}
          {withNote ? (
            <div className="lw-field">
              <label htmlFor={`${id}-note`}>{t("note")}</label>
              <textarea id={`${id}-note`} name="note" rows={3} value={f.note} onChange={(e) => set("note")(e.target.value)} placeholder={t("notePlaceholder")} maxLength={1000} {...field("note")} />
              {errorText("note")}
            </div>
          ) : (
            <button type="button" className="lw-co-link" onClick={() => setWithNote(true)}><MessageSquarePlus size={16} aria-hidden="true" /> {t("addNote")}</button>
          )}
        </Step>

        <div className="lw-hp" aria-hidden="true">
          <label htmlFor={`${id}-website`}>Website</label>
          <input id={`${id}-website`} name="website" tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => set("website")(e.target.value)} placeholder="https://" />
        </div>
      </div>

      <aside className="lw-co-summary">
        <div className="lw-co-summary-head">
          <h2>{t("summary")}</h2>
          <Link href={`/${locale}/cart`}>{t("editCart")}</Link>
        </div>
        <ul className="lw-co-lines">
          {lines.map((l) => (
            <li key={l.variantId}>
              <span className="lw-co-thumb">
                {/* eslint-disable-next-line @next/next/no-img-element -- a stored 320px WebP from the media host, already sized */}
                {l.image ? <img src={l.image} alt="" width={56} height={56} loading="lazy" /> : null}
                <span className="lw-co-qty">{l.quantity}</span>
              </span>
              <span className="lw-co-line-text"><strong>{l.title}</strong>{l.option ? <small>{l.option}</small> : null}</span>
              <Amount cents={l.priceCents * l.quantity} />
            </li>
          ))}
        </ul>
        <dl className="lw-co-totals">
          <div><dt>{t("subtotal", { count: cartCount(lines) })}</dt><dd><Amount cents={subtotal} /></dd></div>
          <div><dt>{t("shipping")}{option ? <small>{t(`method.${option.method}`)}</small> : null}</dt><dd>{option ? <Amount cents={option.priceCents} /> : <span className="lw-co-muted">{t("shippingTbd")}</span>}</dd></div>
          <div className="lw-summary-total"><dt>{t("total")}</dt><dd><Amount cents={subtotal + (option?.priceCents ?? 0)} /></dd></div>
        </dl>
        {pricesChanged ? <p className="lw-note">{t("pricesChanged")}</p> : null}
        <CurrencyNote />
        <label className="lw-check lw-co-consent">
          <input type="checkbox" name="consent" checked={consent} onChange={(e) => { setConsent(e.target.checked); clear("consent"); }} {...field("consent")} />
          <span>{t("consent")}</span>
        </label>
        {errorText("consent")}
        <Turnstile locale={locale} onToken={onToken} resetKey={resetKey} />
        {errorText("turnstile")}
        <button type="submit" className="lw-cta lw-cta-gold lw-cta-block" disabled={busy}>
          <Lock size={16} aria-hidden="true" /> {busy ? t("placing") : t("place")}
        </button>
        <ul className="lw-co-assure">
          <li><Lock size={15} aria-hidden="true" />{t("assureNoCard")}</li>
          <li><Clock size={15} aria-hidden="true" />{t("assureHeld")}</li>
          <li><BadgeCheck size={15} aria-hidden="true" />{t("assureReceipt")}</li>
        </ul>
      </aside>
    </form>
  );
}
