import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Check, CircleCheck, Clock, Package, Truck } from "lucide-react";
import { isLocale, type Locale } from "@lalibela/site-config";
import { trackOrder } from "@/lib/data";
import { Markdown } from "@/components/markdown";
import { whatsappHref } from "@/lib/whatsapp";

// Each customer's own order, as it is now: never cached, never indexed.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

type Props = { params: Promise<{ locale: string; token: string }>; searchParams: Promise<{ placed?: string }> };
const STEPS = ["placed", "paid", "cleared", "packed", "shipped", "delivered"] as const;

/** The order behind the private link in the customer's emails: where it is, what to pay and how, what was bought. */
export default async function OrderPage({ params, searchParams }: Props) {
  const { locale: raw, token } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  setRequestLocale(locale);
  const t = await getTranslations("order");
  const o = await trackOrder(token, locale);
  if (!o) notFound();
  const placed = (await searchParams).placed === "1";
  const at = (iso: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Addis_Ababa" }).format(new Date(iso));
  const money = (cents: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "USD" }).format(cents / 100);
  const reached = (step: string) => o.history.find((h) => h.to === step);
  const stepIndex = STEPS.indexOf(o.status as (typeof STEPS)[number]);
  const cancelled = o.status === "cancelled";
  const quoting = o.status === "placed" && !o.shippingConfirmed; // staff are checking the day's postal rate
  const state = quoting ? "quote" : o.status;
  const owed = Math.max(0, o.totalCents - o.paidCents);
  const country = new Intl.DisplayNames([locale], { type: "region" }).of(o.country) ?? o.country;

  return (
    <>
      <header className="lw-page-head">
        <div className="lw-container">
          <p className="lw-eyebrow-dark">{t("reference", { reference: o.reference })}</p>
          <h1>{placed ? t("thanksTitle") : t("title")}</h1>
          <p>{placed ? t("thanksText", { name: o.name.split(" ")[0] ?? o.name }) : t("lead", { date: at(o.createdAtUtc) })}</p>
        </div>
      </header>
      <div className="lw-container lw-band-tight lw-order-layout">
        <div className="lw-order-main">
          {cancelled ? (
            <section className="lw-order-card lw-order-cancelled">
              <h2>{t("cancelledTitle")}</h2>
              <p>{o.history.findLast((h) => h.to === "cancelled")?.reason ?? t("cancelledText")}</p>
            </section>
          ) : (
            <section className="lw-order-card">
              <h2>{t(`status.${state}`)}</h2>
              <p className="lw-order-status-text">{t(`statusText.${state}`, { days: `${o.daysMin}–${o.daysMax}` })}</p>
              <ol className="lw-order-steps">
                {STEPS.map((step, i) => {
                  const done = i <= stepIndex;
                  const when = reached(step);
                  return (
                    <li key={step} className={done ? "is-done" : i === stepIndex + 1 ? "is-next" : undefined} aria-current={i === stepIndex ? "step" : undefined}>
                      <span className="lw-order-step-dot" aria-hidden="true">{done ? <Check size={14} /> : i + 1}</span>
                      <span><strong>{t(`step.${step}`)}</strong>{when ? <small>{at(when.atUtc)}</small> : null}</span>
                    </li>
                  );
                })}
              </ol>
              {o.trackingNumber ? (
                <p className="lw-order-tracking"><Truck size={18} aria-hidden="true" /> {t("trackingWith", { carrier: o.carrier ?? "", number: o.trackingNumber })}</p>
              ) : null}
            </section>
          )}

          {o.status === "placed" && !quoting ? (
            <section className="lw-order-card lw-order-pay">
              <h2><Clock size={20} aria-hidden="true" /> {t("payTitle", { amount: money(owed) })}</h2>
              <p>{t("payBy", { date: at(o.reservedUntilUtc) })}</p>
              {o.instructions ? <Markdown text={o.instructions} className="lw-prose" /> : <p>{t("payWillEmail")}</p>}
              <p className="lw-note">{t("payReference", { reference: o.reference })}</p>
            </section>
          ) : null}

          <section className="lw-order-card">
            <h2><Package size={20} aria-hidden="true" /> {t("items")}</h2>
            <ul className="lw-summary-lines">
              {o.lines.map((l, i) => (
                <li key={i}><span>{l.quantity} × {l.title}{l.option ? <small>{l.option}</small> : null}</span><span>{money(l.totalCents)}</span></li>
              ))}
            </ul>
            <dl className="lw-order-totals">
              <div><dt>{t("subtotal")}</dt><dd>{money(o.subtotalCents)}</dd></div>
              <div><dt>{t(quoting ? "shippingEstimate" : "shipping", { method: t(`method.${o.method}`), min: o.daysMin, max: o.daysMax })}</dt><dd>{money(o.shippingCents)}</dd></div>
              <div className="lw-summary-total"><dt>{quoting ? t("totalEstimate") : t("total")}</dt><dd>{money(o.totalCents)}</dd></div>
              {o.paidCents > 0 ? <div><dt>{t("paid")}</dt><dd>{money(o.paidCents)}</dd></div> : null}
            </dl>
          </section>
        </div>

        <aside className="lw-order-side">
          <div className="lw-order-card">
            <h2>{t("deliverTo")}</h2>
            <p>{o.name}<br />{o.city}, {country}</p>
          </div>
          <div className="lw-order-card">
            <h2>{t("questions")}</h2>
            <p>{t("questionsText")}</p>
            <a className="lw-cta lw-cta-brown lw-cta-block" href={whatsappHref(t("whatsappHello", { reference: o.reference }))}>{t("whatsapp")}</a>
          </div>
          <p><Link href={`/${locale}/products`} className="lw-link-arrow"><CircleCheck size={16} aria-hidden="true" /> {t("keepShopping")}</Link></p>
        </aside>
      </div>
    </>
  );
}
