"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, Minus, MessageCircle, Plus, Send } from "lucide-react";

const INTERESTS = ["history", "culture", "faith", "festivals", "trekking", "nature", "wildlife", "photography", "adventure", "people"] as const;
/** Where most travellers come from first, then every other country, named in the visitor's language. */
const COMMON = ["DE", "FR", "US", "GB", "CH", "AT", "NL", "BE", "IT", "ES", "CA", "AU"];
const ALL = "AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FR GA GB GD GE GH GM GN GQ GR GT GW GY HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KM KN KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MK ML MM MN MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NZ OM PA PE PG PH PK PL PT PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TW TZ UA UG US UY UZ VA VC VE VN VU WS YE ZA ZM ZW".split(" ");

type Errors = Record<string, string[]>;

/** The trip enquiry: answered by a person with a plan and a price, in the visitor's language (docs/modules/bookings/workflows.md). */
export function EnquiryForm({ locale, tourSlug, tourTitle, whatsapp }: { locale: string; tourSlug?: string; tourTitle?: string; whatsapp: string }) {
  const t = useTranslations("enquiry");
  const [v, setV] = useState({ name: "", email: "", phone: "", country: "", startDate: "", message: "", website: "" });
  const [flexible, setFlexible] = useState(true);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [interests, setInterests] = useState<string[]>([]);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);

  const countries = useMemo(() => {
    const names = new Intl.DisplayNames([locale], { type: "region" });
    const named = (c: string) => ({ code: c, name: names.of(c) ?? c });
    return { common: COMMON.map(named), rest: ALL.filter((c) => !COMMON.includes(c)).map(named).sort((a, b) => a.name.localeCompare(b.name, locale)) };
  }, [locale]);

  const field = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [k]: e.target.value }));
  const FIELDS = ["name", "email", "phone", "country", "startDate", "adults", "children", "message", "interests", "consent"];
  const err = (k: string) => (errors[k] ? (FIELDS.includes(k) ? t(`error.${k}`) : errors[k][0]) : undefined);
  const describedBy = (k: string) => (err(k) ? `enq-${k}-error` : undefined);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setFailure(null); setErrors({});
    try {
      const response = await fetch("/api/enquiry", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...v, locale, tourSlug, flexibleDates: flexible, adults, children, interests, consent }),
      });
      const body = (await response.json().catch(() => ({}))) as { success?: boolean; message?: string; errors?: Errors; data?: { reference?: string } };
      if (response.ok && body.success) { setDone(body.data?.reference ?? ""); return; }
      if (body.errors) setErrors(body.errors);
      setFailure(response.status === 429 || response.status === 409 ? t("tooMany") : body.errors ? t("checkFields") : t("failed"));
    } catch {
      setFailure(t("failed"));
    } finally {
      setBusy(false);
    }
  }

  if (done !== null) {
    return (
      <div className="lw-enquiry-done" role="status">
        <CheckCircle2 size={40} aria-hidden="true" />
        <h3>{t("thanksTitle")}</h3>
        <p>{t("thanksText", { email: v.email })}</p>
        {done ? <p className="lw-enquiry-ref">{t("reference")} <strong>{done}</strong></p> : null}
        <ol className="lw-enquiry-steps">
          <li>{t("step1")}</li><li>{t("step2")}</li><li>{t("step3")}</li>
        </ol>
        <a className="lw-cta lw-cta-line" href={whatsapp} rel="noopener"><MessageCircle size={18} aria-hidden="true" />{t("whatsappToo")}</a>
      </div>
    );
  }

  const counter = (label: string, value: number, set: (n: number) => void, min: number, max: number, id: string) => (
    <div className="lw-counter">
      <span id={`${id}-label`}>{label}</span>
      <div role="group" aria-labelledby={`${id}-label`}>
        <button type="button" onClick={() => set(Math.max(min, value - 1))} disabled={value <= min} aria-label={t("less", { what: label })}><Minus size={16} aria-hidden="true" /></button>
        <output aria-live="polite">{value}</output>
        <button type="button" onClick={() => set(Math.min(max, value + 1))} disabled={value >= max} aria-label={t("more", { what: label })}><Plus size={16} aria-hidden="true" /></button>
      </div>
    </div>
  );

  return (
    <form className="lw-enquiry" onSubmit={submit} noValidate>
      {tourTitle ? <p className="lw-enquiry-about">{t("about", { tour: tourTitle })}</p> : null}
      {failure ? <p className="lw-enquiry-alert" role="alert">{failure}</p> : null}
      <div className="lw-enquiry-grid">
        <label className="lw-field">
          <span>{t("name")} *</span>
          <input name="name" autoComplete="name" required maxLength={120} placeholder={t("namePlaceholder")} value={v.name} onChange={field("name")} aria-invalid={Boolean(err("name"))} aria-describedby={describedBy("name")} />
          {err("name") ? <small id="enq-name-error">{err("name")}</small> : null}
        </label>
        <label className="lw-field">
          <span>{t("email")} *</span>
          <input name="email" type="email" autoComplete="email" inputMode="email" required maxLength={254} placeholder={t("emailPlaceholder")} value={v.email} onChange={field("email")} aria-invalid={Boolean(err("email"))} aria-describedby={describedBy("email")} />
          {err("email") ? <small id="enq-email-error">{err("email")}</small> : null}
        </label>
        <label className="lw-field">
          <span>{t("phone")}</span>
          <input name="phone" type="tel" autoComplete="tel" maxLength={20} placeholder={t("phonePlaceholder")} value={v.phone} onChange={field("phone")} aria-invalid={Boolean(err("phone"))} aria-describedby={describedBy("phone")} />
          {err("phone") ? <small id="enq-phone-error">{err("phone")}</small> : <small>{t("phoneHint")}</small>}
        </label>
        <label className="lw-field">
          <span>{t("country")}</span>
          <select name="country" autoComplete="country" value={v.country} onChange={field("country")}>
            <option value="">{t("choose")}</option>
            <optgroup label={t("commonCountries")}>{countries.common.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</optgroup>
            <optgroup label={t("allCountries")}>{countries.rest.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</optgroup>
          </select>
        </label>
        <label className="lw-field">
          <span>{t("startDate")}</span>
          <input name="startDate" type="date" min={today} value={v.startDate} onChange={field("startDate")} aria-invalid={Boolean(err("startDate"))} aria-describedby={describedBy("startDate")} />
          {err("startDate") ? <small id="enq-startDate-error">{err("startDate")}</small> : null}
        </label>
        <label className="lw-check lw-check-inline">
          <input type="checkbox" checked={flexible} onChange={(e) => setFlexible(e.target.checked)} />
          <span>{t("flexible")}</span>
        </label>
      </div>
      <div className="lw-enquiry-party">
        {counter(t("adults"), adults, setAdults, 1, 30, "enq-adults")}
        {counter(t("children"), children, setChildren, 0, 20, "enq-children")}
      </div>
      <fieldset className="lw-enquiry-interests">
        <legend>{t("interests")}</legend>
        <div>
          {INTERESTS.map((i) => {
            const on = interests.includes(i);
            return <button key={i} type="button" aria-pressed={on} onClick={() => setInterests((all) => (on ? all.filter((x) => x !== i) : [...all, i]))}>{t(`interest.${i}`)}</button>;
          })}
        </div>
      </fieldset>
      <label className="lw-field">
        <span>{t("message")}</span>
        <textarea name="message" rows={5} maxLength={2000} placeholder={t("messagePlaceholder")} value={v.message} onChange={field("message")} aria-invalid={Boolean(err("message"))} />
        {err("message") ? <small>{err("message")}</small> : null}
      </label>
      {/* Left empty by people; robots fill it in. */}
      <div aria-hidden="true" className="lw-hp">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" value={v.website} onChange={field("website")} /></label>
      </div>
      <label className="lw-check">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} aria-invalid={Boolean(err("consent"))} aria-describedby={describedBy("consent")} />
        <span>{t("consent")}</span>
      </label>
      {err("consent") ? <small className="lw-field-error" id="enq-consent-error">{err("consent")}</small> : null}
      <button type="submit" className="lw-cta lw-cta-gold" disabled={busy}><Send size={18} aria-hidden="true" />{busy ? t("sending") : t("send")}</button>
      <p className="lw-note">{t("promise")}</p>
    </form>
  );
}
