"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CountrySelect } from "./country-select";
import { Turnstile } from "./turnstile";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, MessageCircle, Minus, Plus, Send } from "lucide-react";
import type { Image } from "@/lib/data";
import { Picture } from "./picture";

export interface PlaceOption { id: string; name: string; region: string | null; cover: Image | null }

const INTERESTS = ["history", "culture", "faith", "festivals", "trekking", "nature", "wildlife", "photography", "adventure", "people"] as const;
const BUDGETS = ["under_1500", "1500_3000", "3000_5000", "over_5000"] as const;
const COMFORTS = ["simple", "comfort", "boutique"] as const;
type Errors = Record<string, string[]>;
const STEPS = ["where", "when", "style", "you"] as const;
const FIELD_STEP: Record<string, number> = { destinations: 0, startDate: 1, days: 1, adults: 1, children: 1, interests: 2, budget: 2, comfort: 2 };

/** The custom trip builder: four short steps, sent as an enquiry the team answers with a plan and a price (docs/modules/bookings/workflows.md#trip-builder). */
export function TripBuilder({ locale, places, whatsapp }: { locale: string; places: PlaceOption[]; whatsapp: string }) {
  const t = useTranslations("builder");
  const te = useTranslations("enquiry");
  const [step, setStep] = useState(0);
  const [chosen, setChosen] = useState<string[]>([]);
  const [startDate, setStartDate] = useState("");
  const [flexible, setFlexible] = useState(true);
  const [days, setDays] = useState(8);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [interests, setInterests] = useState<string[]>([]);
  const [budget, setBudget] = useState<string>("");
  const [comfort, setComfort] = useState<string>("comfort");
  const [v, setV] = useState({ name: "", email: "", phone: "", country: "", message: "", website: "" });
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [human, setHuman] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [done, setDone] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const field = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [k]: e.target.value }));
  const FIELDS = ["turnstile", "name", "email", "phone", "country", "startDate", "adults", "children", "message", "interests", "consent"];
  const err = (k: string) => (errors[k] ? (FIELDS.includes(k) ? te(`error.${k}`) : t(`error.${k}`)) : undefined);

  const toggle = (list: string[], set: (x: string[]) => void, value: string) => set(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (step < STEPS.length - 1) { setStep(step + 1); return; }
    setBusy(true); setFailure(null); setErrors({});
    try {
      const response = await fetch("/api/enquiry", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ turnstile: human,
          ...v, locale, source: "builder", destinations: chosen, days, budget: budget || null, comfort, startDate, flexibleDates: flexible, adults, children, interests, consent,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as { success?: boolean; errors?: Errors; data?: { reference?: string } };
      if (response.ok && body.success) { setDone(body.data?.reference ?? ""); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
      setRetry((n) => n + 1);
      if (body.errors) {
        setErrors(body.errors);
        const first = Math.min(...Object.keys(body.errors).map((k) => FIELD_STEP[k] ?? 3));
        setStep(first);
      }
      setFailure(response.status === 409 || response.status === 429 ? te("tooMany") : body.errors ? te("checkFields") : te("failed"));
    } catch {
      setFailure(te("failed"));
    } finally {
      setBusy(false);
    }
  }

  if (done !== null) {
    return (
      <div className="lw-enquiry-done" role="status">
        <CheckCircle2 size={40} aria-hidden="true" />
        <h2>{t("thanksTitle")}</h2>
        <p>{te("thanksText", { email: v.email })}</p>
        {done ? <p className="lw-enquiry-ref">{te("reference")} <strong>{done}</strong></p> : null}
        <ol className="lw-enquiry-steps"><li>{te("step1")}</li><li>{te("step2")}</li><li>{te("step3")}</li></ol>
        <a className="lw-cta lw-cta-line" href={whatsapp} rel="noopener"><MessageCircle size={18} aria-hidden="true" />{te("whatsappToo")}</a>
      </div>
    );
  }

  const counter = (label: string, value: number, set: (n: number) => void, min: number, max: number, id: string) => (
    <div className="lw-counter">
      <span id={`${id}-label`}>{label}</span>
      <div role="group" aria-labelledby={`${id}-label`}>
        <button type="button" onClick={() => set(Math.max(min, value - 1))} disabled={value <= min} aria-label={te("less", { what: label })}><Minus size={16} aria-hidden="true" /></button>
        <output aria-live="polite">{value}</output>
        <button type="button" onClick={() => set(Math.min(max, value + 1))} disabled={value >= max} aria-label={te("more", { what: label })}><Plus size={16} aria-hidden="true" /></button>
      </div>
    </div>
  );
  const choice = (name: string, value: string, selected: boolean, onPick: () => void, title: ReactNode, hint: ReactNode) => (
    <label key={value} className={`lw-choice${selected ? " is-on" : ""}`}>
      <input type="radio" name={name} value={value} checked={selected} onChange={onPick} />
      <strong>{title}</strong><span>{hint}</span>
    </label>
  );
  const chosenNames = places.filter((p) => chosen.includes(p.id)).map((p) => p.name);

  return (
    <div className="lw-builder">
      <form className="lw-builder-main" method="post" onSubmit={submit} noValidate>
        <ol className="lw-builder-steps" aria-label={t("progress")}>
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === step ? "step" : undefined} className={i < step ? "is-done" : undefined}>
              <button type="button" onClick={() => setStep(i)} disabled={i > step}>
                <span className="lw-builder-dot">{i < step ? <Check size={14} aria-hidden="true" /> : i + 1}</span>{t(`step.${s}`)}
              </button>
            </li>
          ))}
        </ol>
        {failure ? <p className="lw-enquiry-alert" role="alert">{failure}</p> : null}

        {step === 0 ? (
          <fieldset className="lw-builder-panel">
            <legend><h2>{t("where.title")}</h2><p>{t("where.lead")}</p></legend>
            <div className="lw-place-grid">
              {places.map((p) => {
                const on = chosen.includes(p.id);
                return (
                  <button key={p.id} type="button" className={`lw-place${on ? " is-on" : ""}`} aria-pressed={on} onClick={() => toggle(chosen, setChosen, p.id)}>
                    {p.cover ? <Picture image={p.cover} locale={locale} sizes="(max-width: 640px) 50vw, 220px" className="lw-place-img" /> : <span className="lw-place-img" />}
                    <span className="lw-place-text"><strong>{p.name}</strong>{p.region ? <span>{p.region}</span> : null}</span>
                    <span className="lw-place-check" aria-hidden="true"><Check size={16} /></span>
                  </button>
                );
              })}
            </div>
            <p className="lw-note">{chosen.length === 0 ? t("where.none") : t("where.count", { count: chosen.length })}</p>
          </fieldset>
        ) : null}

        {step === 1 ? (
          <fieldset className="lw-builder-panel">
            <legend><h2>{t("when.title")}</h2><p>{t("when.lead")}</p></legend>
            <div className="lw-enquiry-grid">
              <label className="lw-field">
                <span>{te("startDate")}</span>
                <input type="date" min={today} value={startDate} onChange={(e) => setStartDate(e.target.value)} aria-invalid={Boolean(err("startDate"))} />
                {err("startDate") ? <small className="lw-field-error">{err("startDate")}</small> : null}
              </label>
              <label className="lw-check lw-check-inline"><input type="checkbox" checked={flexible} onChange={(e) => setFlexible(e.target.checked)} /><span>{te("flexible")}</span></label>
            </div>
            <label className="lw-field lw-range">
              <span>{t("when.days")} <output>{t("when.daysValue", { count: days })}</output></span>
              <input type="range" min={3} max={21} value={days} onChange={(e) => setDays(Number(e.target.value))} aria-valuetext={t("when.daysValue", { count: days })} />
              <small>{t("when.daysHint")}</small>
            </label>
            <div className="lw-enquiry-party">
              {counter(te("adults"), adults, setAdults, 1, 30, "b-adults")}
              {counter(te("children"), children, setChildren, 0, 20, "b-children")}
            </div>
          </fieldset>
        ) : null}

        {step === 2 ? (
          <fieldset className="lw-builder-panel">
            <legend><h2>{t("style.title")}</h2><p>{t("style.lead")}</p></legend>
            <div className="lw-enquiry-interests">
              <span className="lw-builder-label">{te("interests")}</span>
              <div>
                {INTERESTS.map((i) => <button key={i} type="button" aria-pressed={interests.includes(i)} onClick={() => toggle(interests, setInterests, i)}>{te(`interest.${i}`)}</button>)}
              </div>
            </div>
            <div role="radiogroup" aria-label={t("style.budget")} className="lw-choice-group">
              <span className="lw-builder-label">{t("style.budget")}</span>
              <div className="lw-choices">{BUDGETS.map((b) => choice("budget", b, budget === b, () => setBudget(b), t(`budget.${b}`), t(`budgetHint.${b}`)))}</div>
            </div>
            <div role="radiogroup" aria-label={t("style.comfort")} className="lw-choice-group">
              <span className="lw-builder-label">{t("style.comfort")}</span>
              <div className="lw-choices">{COMFORTS.map((c) => choice("comfort", c, comfort === c, () => setComfort(c), t(`comfort.${c}`), t(`comfortHint.${c}`)))}</div>
            </div>
          </fieldset>
        ) : null}

        {step === 3 ? (
          <fieldset className="lw-builder-panel">
            <legend><h2>{t("you.title")}</h2><p>{t("you.lead")}</p></legend>
            <div className="lw-enquiry-grid">
              <label className="lw-field"><span>{te("name")} *</span>
                <input name="name" autoComplete="name" required maxLength={120} placeholder={te("namePlaceholder")} value={v.name} onChange={field("name")} aria-invalid={Boolean(err("name"))} />
                {err("name") ? <small className="lw-field-error">{err("name")}</small> : null}</label>
              <label className="lw-field"><span>{te("email")} *</span>
                <input name="email" type="email" autoComplete="email" inputMode="email" required maxLength={254} placeholder={te("emailPlaceholder")} value={v.email} onChange={field("email")} aria-invalid={Boolean(err("email"))} />
                {err("email") ? <small className="lw-field-error">{err("email")}</small> : null}</label>
              <label className="lw-field"><span>{te("phone")}</span>
                <input name="phone" type="tel" autoComplete="tel" maxLength={20} placeholder={te("phonePlaceholder")} value={v.phone} onChange={field("phone")} aria-invalid={Boolean(err("phone"))} />
                {err("phone") ? <small className="lw-field-error">{err("phone")}</small> : <small>{te("phoneHint")}</small>}</label>
              <div className="lw-field">
          <label htmlFor="enq-country">{te("country")}</label>
          <CountrySelect id="enq-country" locale={locale} value={v.country} onChange={(c) => setV((x) => ({ ...x, country: c }))} />
        </div>
            </div>
            <label className="lw-field"><span>{te("message")}</span>
              <textarea rows={4} maxLength={2000} placeholder={t("you.messagePlaceholder")} value={v.message} onChange={field("message")} />
              {err("message") ? <small className="lw-field-error">{err("message")}</small> : null}</label>
            <div aria-hidden="true" className="lw-hp"><label>Website<input name="website" tabIndex={-1} autoComplete="off" value={v.website} onChange={field("website")} /></label></div>
            <label className="lw-check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} aria-invalid={Boolean(err("consent"))} /><span>{te("consent")}</span></label>
            {err("consent") ? <small className="lw-field-error">{err("consent")}</small> : null}
            <Turnstile locale={locale} onToken={setHuman} resetKey={retry} />
            {err("turnstile") ? <small className="lw-field-error">{err("turnstile")}</small> : null}
          </fieldset>
        ) : null}

        <div className="lw-builder-nav">
          {step > 0 ? <button type="button" className="lw-cta lw-cta-line" onClick={() => setStep(step - 1)}><ArrowLeft size={18} aria-hidden="true" />{t("back")}</button> : <span />}
          {step < STEPS.length - 1
            ? <button type="submit" className="lw-cta lw-cta-gold">{t("next")}<ArrowRight size={18} aria-hidden="true" /></button>
            : <button type="submit" className="lw-cta lw-cta-gold" disabled={busy}><Send size={18} aria-hidden="true" />{busy ? te("sending") : t("send")}</button>}
        </div>
      </form>

      <aside className="lw-builder-summary" aria-label={t("summary")}>
        <h2>{t("summary")}</h2>
        <dl>
          <div><dt>{t("step.where")}</dt><dd>{chosenNames.length ? chosenNames.join(", ") : t("where.suggest")}</dd></div>
          <div><dt>{t("step.when")}</dt><dd>{startDate ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${startDate}T12:00:00`)) : t("when.anytime")}{flexible ? ` · ${t("when.flexibleShort")}` : ""}</dd></div>
          <div><dt>{t("when.days")}</dt><dd>{t("when.daysValue", { count: days })}</dd></div>
          <div><dt>{t("travellers")}</dt><dd>{t("party", { adults, children })}</dd></div>
          {interests.length ? <div><dt>{te("interests")}</dt><dd>{interests.map((i) => te(`interest.${i}`)).join(", ")}</dd></div> : null}
          {budget ? <div><dt>{t("style.budget")}</dt><dd>{t(`budget.${budget}`)}</dd></div> : null}
          <div><dt>{t("style.comfort")}</dt><dd>{t(`comfort.${comfort}`)}</dd></div>
        </dl>
        <p className="lw-note">{te("promise")}</p>
        <a className="lw-link-arrow" href={whatsapp} rel="noopener"><MessageCircle size={16} aria-hidden="true" />{t("orWhatsapp")}</a>
      </aside>
    </div>
  );
}
