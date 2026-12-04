import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { apiFetch } from "@/lib/api";
import { money } from "@/lib/bookings";
import type { SiteSettings } from "@/lib/content";
import { grams, type OrderDetail } from "@/lib/shop";
import { accessToken, can, requireMe } from "@/lib/session";
import { PrintBar } from "@/components/print/print-bar";

export const dynamic = "force-dynamic";

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DOCS = ["receipt", "packing-slip"] as const;
type Doc = (typeof DOCS)[number];
type Props = { params: Promise<{ locale: string; id: string; doc: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations("shop.print");
  const { doc } = await params;
  return { title: doc === "packing-slip" ? t("slipTitle") : t("receiptTitle") };
}

const date = (iso: string | null | undefined) => (iso ? new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Africa/Addis_Ababa" }).format(new Date(iso)) : "—");
const countryName = (code: string) => new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;

/**
 * The itemised receipt that goes in the parcel and to customs ("new handmade item, not an antique"), and the packing
 * slip staff pack from (docs/modules/shop/workflows.md#pack-and-ship). Printed from the browser, or saved as PDF.
 */
export default async function OrderDocument({ params }: Props) {
  const { locale, id, doc: raw } = await params;
  if (!GUID.test(id) || !DOCS.includes(raw as Doc)) notFound();
  const doc = raw as Doc;
  const me = await requireMe(locale);
  if (!can(me, "shop.orders.view")) notFound();
  const t = await getTranslations("shop.print");
  const token = await accessToken();
  const [orderResult, settingsResult] = await Promise.all([
    apiFetch<OrderDetail>(`/api/v1/shop/orders/${id}`, { token }),
    apiFetch<SiteSettings>("/api/v1/content/settings/travel", { token }),
  ]);
  const o = orderResult.body.data;
  if (!o) notFound();
  const s = settingsResult.body.data;
  const seller = s?.legalName ?? s?.businessName ?? "Lalibela Wonders";
  const sellerAddress = [s?.street, [s?.postalCode, s?.town].filter(Boolean).join(" "), s?.region, s?.country ? countryName(s.country) : "Ethiopia"].filter(Boolean);
  const paidAt = o.history.find((h) => h.to === "paid")?.atUtc ?? null;
  const paid = o.paidCents >= o.totalCents;
  const a = o.address;
  const pieces = o.lines.reduce((n, l) => n + l.quantity, 0);
  const title = doc === "packing-slip" ? t("slipTitle") : paid ? t("receiptTitle") : t("proformaTitle");

  return (
    <>
      <PrintBar back={`/${locale}/shop/orders/${o.id}`} backLabel={t("back", { reference: o.reference })} printLabel={t("print")} />
      <article className="lw-doc">
        <header className="lw-doc-head">
          <div className="lw-doc-brand">
            {/* eslint-disable-next-line @next/next/no-img-element -- the app's own static logo */}
            <img src="/brand/logo-128.png" alt="" />
            <div>
              <strong>{seller}</strong>
              {sellerAddress.map((line) => <p key={line}>{line}</p>)}
              {s?.phone ? <p>{s.phone}</p> : null}
              {s?.email ? <p>{s.email}</p> : null}
            </div>
          </div>
          <div className="lw-doc-meta">
            <h1>{title}</h1>
            <dl>
              <dt>{t("reference")}</dt><dd>{o.reference}</dd>
              <dt>{t("ordered")}</dt><dd>{date(o.createdAtUtc)}</dd>
              {doc === "receipt" ? <><dt>{t("paidOn")}</dt><dd>{paid ? date(paidAt) : t("notPaid")}</dd></> : null}
              <dt>{t("method")}</dt><dd>{t(`methods.${o.method}`)}</dd>
            </dl>
          </div>
        </header>

        <section className="lw-doc-parties">
          <div>
            <h2>{t("shipTo")}</h2>
            <div className={doc === "packing-slip" ? "lw-doc-ship" : undefined}>
              <p><strong>{a.name}</strong></p>
              <p>{a.line1}</p>
              {a.line2 ? <p>{a.line2}</p> : null}
              <p>{[a.postalCode, a.city].filter(Boolean).join(" ")}</p>
              {a.region ? <p>{a.region}</p> : null}
              <p><strong>{countryName(a.country).toUpperCase()}</strong></p>
              {o.phone ? <p>{o.phone}</p> : null}
            </div>
          </div>
          <div>
            <h2>{doc === "receipt" ? t("buyer") : t("parcel")}</h2>
            {doc === "receipt" ? (
              <><p>{o.name}</p><p>{o.email}</p></>
            ) : (
              <><p>{t("pieces", { count: pieces })}</p><p>{t("weight", { weight: grams(o.weightGrams) })}</p>{o.carrier ? <p>{o.carrier} {o.trackingNumber}</p> : null}</>
            )}
          </div>
        </section>

        {doc === "receipt" ? (
          <>
            <table>
              <thead><tr><th>{t("item")}</th><th>{t("sku")}</th><th className="num">{t("qty")}</th><th className="num">{t("unit")}</th><th className="num">{t("amount")}</th></tr></thead>
              <tbody>
                {o.lines.map((l) => (
                  <tr key={l.variantId}>
                    <td>{l.title}{l.option ? <small>{l.option}</small> : null}<small>{t("lineOrigin")}</small></td>
                    <td>{l.sku}</td>
                    <td className="num">{l.quantity}</td>
                    <td className="num">{money(l.unitCents)}</td>
                    <td className="num">{money(l.totalCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="lw-doc-totals">
              <div><span>{t("subtotal")}</span><span>{money(o.subtotalCents)}</span></div>
              <div><span>{o.shippingConfirmedAtUtc ? t("shipping") : t("shippingEstimate")}</span><span>{money(o.shippingCents)}</span></div>
              <div className="is-total"><span>{t("total")}</span><span>{money(o.totalCents)}</span></div>
              <div><span>{t("paid")}</span><span>{money(o.paidCents)}</span></div>
            </div>
            <section className="lw-doc-declaration">
              <strong>{t("declarationTitle")}</strong>
              <p>{t("declarationText")}</p>
            </section>
            <div className="lw-doc-sign">
              <div><span>{t("signedFor", { seller })}</span></div>
              <div><span>{t("date")}</span></div>
            </div>
            <p className="lw-doc-foot">{t("receiptFoot")}</p>
          </>
        ) : (
          <>
            <table>
              <thead><tr><th style={{ width: 28 }} /><th>{t("item")}</th><th>{t("sku")}</th><th className="num">{t("qty")}</th><th className="num">{t("each")}</th></tr></thead>
              <tbody>
                {o.lines.map((l) => (
                  <tr key={l.variantId}>
                    <td><span className="lw-doc-check" /></td>
                    <td>{l.title}{l.option ? <small>{l.option}</small> : null}</td>
                    <td>{l.sku}</td>
                    <td className="num"><strong>{l.quantity}</strong></td>
                    <td className="num">{grams(l.weightGrams)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {o.giftMessage ? <section className="lw-doc-box"><h2>{t("giftCard")}</h2><p style={{ whiteSpace: "pre-line" }}>{o.giftMessage}</p></section> : null}
            {o.note ? <section className="lw-doc-box"><h2>{t("customerNote")}</h2><p style={{ whiteSpace: "pre-line" }}>{o.note}</p></section> : null}
            <section className="lw-doc-box">
              <h2>{t("beforeClosing")}</h2>
              {(["receipt", "customs", "photos", "gift"] as const).filter((k) => k !== "gift" || o.giftMessage).map((k) => (
                <p key={k}><span className="lw-doc-check" /> {t(`closing.${k}`)}</p>
              ))}
            </section>
            <div className="lw-doc-sign">
              <div><span>{t("packedBy")}</span></div>
              <div><span>{t("date")}</span></div>
            </div>
          </>
        )}
      </article>
    </>
  );
}
