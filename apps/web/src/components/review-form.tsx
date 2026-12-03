"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, Send, Star } from "lucide-react";
import { CountrySelect } from "./country-select";
import { Turnstile } from "./turnstile";

/** The traveller's review, through their personal link (docs/modules/bookings/workflows.md#reviews). */
export function ReviewForm({ locale, token, name, country }: { locale: string; token: string; name: string; country: string | null }) {
  const t = useTranslations("reviews");
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [v, setV] = useState({ title: "", text: "", displayName: name, country: country ?? "", website: "" });
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [human, setHuman] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [done, setDone] = useState(false);
  const FIELDS = ["turnstile", "rating", "text", "displayName", "consent", "title", "country"];
  const err = (k: string) => (errors[k] ? (FIELDS.includes(k) ? t(`error.${k}`) : errors[k][0]) : undefined);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setFailure(null); setErrors({});
    try {
      const response = await fetch("/api/review", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ turnstile: human, token, rating, ...v, country: v.country || null, title: v.title || null, consent }) });
      const body = (await response.json().catch(() => ({}))) as { success?: boolean; errors?: Record<string, string[]> };
      if (response.ok && body.success) { setDone(true); return; }
      if (body.errors) setErrors(body.errors);
      setRetry((n) => n + 1);
      setFailure(response.status === 404 ? t("gone") : body.errors ? t("checkFields") : t("failed"));
    } catch {
      setFailure(t("failed"));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="lw-enquiry-done" role="status">
        <CheckCircle2 size={40} aria-hidden="true" />
        <h2>{t("thanksTitle")}</h2>
        <p>{t("thanksText")}</p>
      </div>
    );
  }
  const shown = hover || rating;
  return (
    <form className="lw-enquiry" method="post" onSubmit={submit} noValidate>
      {failure ? <p className="lw-enquiry-alert" role="alert">{failure}</p> : null}
      <fieldset className="lw-rating-input" aria-describedby={err("rating") ? "rating-error" : undefined}>
        <legend>{t("ratingQuestion")}</legend>
        <div onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} onMouseEnter={() => setHover(n)} className={n <= shown ? "is-on" : undefined}>
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} />
              <Star size={34} aria-hidden="true" />
              <span className="sr-only">{t("stars", { count: n })}</span>
            </label>
          ))}
          {shown ? <span className="lw-rating-word">{t(`word.${shown}`)}</span> : null}
        </div>
        {err("rating") ? <small id="rating-error" className="lw-field-error">{err("rating")}</small> : null}
      </fieldset>
      <label className="lw-field"><span>{t("titleLabel")}</span>
        <input maxLength={120} placeholder={t("titlePlaceholder")} value={v.title} onChange={(e) => setV((x) => ({ ...x, title: e.target.value }))} />
      </label>
      <label className="lw-field"><span>{t("textLabel")} *</span>
        <textarea rows={6} maxLength={2000} placeholder={t("textPlaceholder")} value={v.text} onChange={(e) => setV((x) => ({ ...x, text: e.target.value }))} aria-invalid={Boolean(err("text"))} />
        {err("text") ? <small className="lw-field-error">{err("text")}</small> : <small>{t("textHint")}</small>}
      </label>
      <div className="lw-enquiry-grid">
        <label className="lw-field"><span>{t("nameLabel")} *</span>
          <input maxLength={80} placeholder="Anna S." value={v.displayName} onChange={(e) => setV((x) => ({ ...x, displayName: e.target.value }))} aria-invalid={Boolean(err("displayName"))} />
          {err("displayName") ? <small className="lw-field-error">{err("displayName")}</small> : <small>{t("nameHint")}</small>}
        </label>
        <div className="lw-field">
          <label htmlFor="review-country">{t("countryLabel")}</label>
          <CountrySelect id="review-country" locale={locale} value={v.country} onChange={(c) => setV((x) => ({ ...x, country: c }))} />
        </div>
      </div>
      <div aria-hidden="true" className="lw-hp"><label>Website<input tabIndex={-1} autoComplete="off" value={v.website} onChange={(e) => setV((x) => ({ ...x, website: e.target.value }))} /></label></div>
      <label className="lw-check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} aria-invalid={Boolean(err("consent"))} /><span>{t("consent")}</span></label>
      {err("consent") ? <small className="lw-field-error">{err("consent")}</small> : null}
      <Turnstile locale={locale} onToken={setHuman} resetKey={retry} />
      {err("turnstile") ? <small className="lw-field-error">{err("turnstile")}</small> : null}
      <button type="submit" className="lw-cta lw-cta-gold" disabled={busy}><Send size={18} aria-hidden="true" />{busy ? t("sending") : t("send")}</button>
    </form>
  );
}
