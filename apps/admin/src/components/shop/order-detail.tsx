"use client";

import { useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Ban, Check, CircleCheck, Scale, FileText, Mail, MessageCircle, Package, Phone, Printer, Truck } from "lucide-react";
import { Button, FormDrawer, FormField, FormSection, Modal, StatusBadge, Textarea } from "@lalibela/ui";
import { LOCALES } from "@/lib/catalog";
import { flag, money, type Ledger } from "@/lib/bookings";
import { CHECKLIST, grams, type OrderDetail } from "@/lib/shop";
import { Field } from "../form-bits";
import { Grid, Hint } from "../kit";
import { sendJson } from "../post-json";
import { Tabbed } from "../shell/tabbed";
import { Facts, Panel } from "../bookings/booking-detail";
import { Progress } from "../bookings/booking-list";
import { PaymentsPanel, type PaymentCan } from "../bookings/payments-panel";

const card = { background: "var(--card)", borderColor: "var(--border)" } as const;
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Addis_Ababa" }) : "—");
const badge = (s: string) => (s === "placed" ? "queued" : s === "paid" ? "pending" : s);

/** One order: what was bought and where it goes, its payments, the export checklist and shipping, and its history. */
export function OrderView({ order: o, ledger, can }: { order: OrderDetail; ledger: Ledger | null; can: PaymentCan & { manage: boolean } }) {
  const t = useTranslations("shop");
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0">
        <Tabbed label={t("order.tabs.label")} idPrefix="order" tabs={[
          { key: "overview", label: t("order.tabs.overview"), content: <OverviewPanel order={o} /> },
          ...(can.payView ? [{ key: "payments", label: t("order.tabs.payments"), content: (
            <PaymentsPanel owner={{ type: "order", id: o.id, reference: o.reference, closed: o.status === "cancelled" }} ledger={ledger} can={can} />
          ) }] : []),
          { key: "shipping", label: t("order.tabs.shipping"), content: <ShippingPanel order={o} /> },
          { key: "history", label: t("order.tabs.history"), content: <HistoryPanel order={o} /> },
        ]} />
      </div>
      <Summary order={o} />
    </div>
  );
}

function Summary({ order: o }: { order: OrderDetail }) {
  const t = useTranslations("shop");
  const router = useRouter();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  async function cancel() {
    setBusy(true);
    const result = await sendJson(`/api/shop/orders/${o.id}/cancel`, { version: o.version, reason });
    setBusy(false);
    if (result.success) { toast.success(result.message); setCancelling(false); router.refresh(); } else toast.error(result.message);
  }
  const phone = o.phone?.replace(/[^0-9]/g, "");
  return (
    <aside className="flex flex-col gap-4 xl:sticky xl:top-14">
      <section className="flex flex-col gap-4 rounded-2xl border p-5" style={card}>
        <div className="flex items-center justify-between gap-2">
          <span style={{ fontFamily: "var(--font-mono)", fontSize: 13, fontWeight: 600 }}>{o.reference}</span>
          <StatusBadge status={badge(o.status)} label={t(`status.${o.status}`)} />
        </div>
        <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted-foreground)", lineHeight: 1.5 }}>
          {o.status === "placed" ? (o.shippingConfirmedAtUtc ? t("next.placed", { date: when(o.reservedUntilUtc) }) : t("next.quote")) : t(`next.${o.status}`)}
        </p>
        {o.actions.includes("confirmShipping") && !o.shippingConfirmedAtUtc ? <ConfirmShipping order={o} /> : null}
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between"><span style={{ fontSize: 12.5, color: "var(--muted-foreground)" }}>{t("order.total")}</span><strong style={{ fontSize: 18, fontVariantNumeric: "tabular-nums" }}>{money(o.totalCents)}</strong></div>
          <Progress value={o.paidCents} max={o.totalCents} />
          <span style={{ fontSize: 12.5, color: "var(--muted-foreground)" }}>{t("order.paidSoFar", { paid: money(o.paidCents) })}</span>
        </div>
        {o.actions.includes("cancel") ? <Button variant="ghost" icon={<Ban className="size-4" />} onClick={() => setCancelling(true)}>{t("order.cancel")}</Button> : null}
      </section>
      <section className="flex flex-col gap-3 rounded-2xl border p-5" style={card}>
        <h2 style={{ margin: 0, fontSize: 13, fontWeight: 700 }}>{flag(o.address.country)} {o.name}</h2>
        <a href={`mailto:${o.email}?subject=${encodeURIComponent(o.reference)}`} className="inline-flex items-center gap-2 hover:underline" style={{ fontSize: 13, color: "var(--primary)", overflowWrap: "anywhere" }}><Mail className="size-4 shrink-0" aria-hidden />{o.email}</a>
        {o.phone ? <a href={`tel:${o.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-2 hover:underline" style={{ fontSize: 13, color: "var(--primary)" }}><Phone className="size-4" aria-hidden />{o.phone}</a> : null}
        {phone ? <a href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:underline" style={{ fontSize: 13, color: "#1f8f4e" }}><MessageCircle className="size-4" aria-hidden />{t("order.whatsApp")}</a> : null}
        <p style={{ margin: 0, fontSize: 12, color: "var(--muted-foreground)" }}>{t("order.writesIn", { language: LOCALES.find((l) => l.code === o.locale)?.name ?? o.locale })}</p>
      </section>
      <Modal open={cancelling} onClose={() => setCancelling(false)} title={t("order.cancelTitle")}>
        <div className="flex flex-col gap-3">
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5 }}>{o.paidCents > 0 ? t("order.cancelPaid", { paid: money(o.paidCents) }) : t("order.cancelUnpaid")}</p>
          <FormField label={t("order.reason")} htmlFor="cancel-reason" hint={t("order.reasonHint")}>
            <Textarea id="cancel-reason" rows={3} maxLength={300} value={reason} placeholder={t("order.reasonPlaceholder")} onChange={(e) => setReason(e.target.value)} autoFocus />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCancelling(false)}>{t("back")}</Button>
            <Button variant="danger" disabled={busy || !reason.trim()} onClick={() => void cancel()}>{t("order.cancel")}</Button>
          </div>
        </div>
      </Modal>
    </aside>
  );
}

function OverviewPanel({ order: o }: { order: OrderDetail }) {
  const t = useTranslations("shop");
  const a = o.address;
  return (
    <div className="flex flex-col gap-4">
      <Panel title={t("order.whatWasBought")}>
        <table className="w-full" style={{ borderCollapse: "collapse", fontSize: 13 }}>
          <tbody>
            {o.lines.map((l) => (
              <tr key={l.variantId} style={{ borderBottom: "1px solid var(--border)" }}>
                <td style={{ padding: "9px 0" }}>
                  <span className="flex flex-col"><span style={{ fontWeight: 600 }}>{l.title}</span>
                    <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{[l.option, l.sku, grams(l.weightGrams)].filter(Boolean).join(" · ")}</span></span>
                </td>
                <td style={{ padding: "9px 8px", textAlign: "right", color: "var(--muted-foreground)", whiteSpace: "nowrap" }}>{l.quantity} × {money(l.unitCents)}</td>
                <td style={{ padding: "9px 0", textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{money(l.totalCents)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td colSpan={2} style={{ padding: "8px 0 2px", color: "var(--muted-foreground)" }}>{t("order.subtotal")}</td><td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{money(o.subtotalCents)}</td></tr>
            <tr><td colSpan={2} style={{ padding: "2px 0", color: "var(--muted-foreground)" }}>{t(o.shippingConfirmedAtUtc ? "order.shippingLine" : "order.shippingEstimate", { method: t(`method.${o.method}`), min: o.daysMin, max: o.daysMax, weight: grams(o.weightGrams) })}</td><td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{money(o.shippingCents)}</td></tr>
            <tr><td colSpan={2} style={{ padding: "6px 0", fontWeight: 700 }}>{t("order.total")}</td><td style={{ textAlign: "right", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{money(o.totalCents)}</td></tr>
          </tfoot>
        </table>
        {o.shippingConfirmedAtUtc ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Hint>{t("confirm.done", { name: o.shippingConfirmedByName ?? "", date: when(o.shippingConfirmedAtUtc) })}</Hint>
            {o.actions.includes("confirmShipping") ? <ConfirmShipping order={o} change /> : null}
          </div>
        ) : o.status === "placed" ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3" style={{ background: "#fff8e6", borderColor: "#f0d68a" }}>
            <span className="flex items-start gap-2" style={{ fontSize: 13, lineHeight: 1.5, maxWidth: 520 }}><Scale className="mt-0.5 size-4 shrink-0" aria-hidden />{t("confirm.callout")}</span>
            {o.actions.includes("confirmShipping") ? <ConfirmShipping order={o} /> : null}
          </div>
        ) : null}
      </Panel>
      <Panel title={t("order.deliverTo")}>
        <address style={{ fontStyle: "normal", fontSize: 13.5, lineHeight: 1.6 }}>
          {a.name}<br />{a.line1}{a.line2 ? <><br />{a.line2}</> : null}<br />{[a.postalCode, a.city].filter(Boolean).join(" ")}{a.region ? `, ${a.region}` : ""}<br />{flag(a.country)} {a.country}
        </address>
        <Facts items={[
          [t("order.placed"), when(o.createdAtUtc)],
          [t("order.giftMessage"), o.giftMessage],
          [t("order.note"), o.note],
        ]} />
      </Panel>
    </div>
  );
}

function ShippingPanel({ order: o }: { order: OrderDetail }) {
  const t = useTranslations("shop");
  const router = useRouter();
  const [items, setItems] = useState<Record<string, boolean>>(o.checklist);
  const [busy, setBusy] = useState(false);
  const [shipping, setShipping] = useState(false);
  const editable = o.actions.includes("checklist");
  const { locale = "en" } = useParams<{ locale?: string }>();

  async function post(path: string, body: object, method = "POST") {
    setBusy(true);
    const result = await sendJson(`/api/shop/orders/${o.id}/${path}`, { version: o.version, ...body }, method);
    setBusy(false);
    if (result.success) { toast.success(result.message); router.refresh(); } else toast.error(result.message);
    return result.success;
  }

  return (
    <div className="flex flex-col gap-4">
      <Panel title={t("checklist.title")} description={t("checklist.lead")}
        actions={editable ? <Button disabled={busy} icon={<Check className="size-4" />} onClick={() => void post("checklist", { items }, "PUT")}>{t("checklist.save")}</Button> : undefined}>
        <ul className="flex flex-col gap-2" style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {CHECKLIST.map((item) => (
            <li key={item}>
              <label className="flex items-start gap-3 rounded-xl border p-3" style={{ borderColor: items[item] ? "#2f8f4e55" : "var(--border)", background: items[item] ? "#f0fdf4" : "var(--card)", cursor: editable ? "pointer" : "default" }}>
                <input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" checked={Boolean(items[item])} disabled={!editable}
                  onChange={(e) => setItems((x) => ({ ...x, [item]: e.target.checked }))} />
                <span className="flex flex-col"><strong style={{ fontSize: 13 }}>{t(`checklist.item.${item}`)}</strong>
                  <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{t(`checklist.hint.${item}`)}</span></span>
              </label>
            </li>
          ))}
        </ul>
        {o.clearedAtUtc ? <Hint>{t("checklist.cleared", { name: o.clearedByName ?? "", date: when(o.clearedAtUtc) })}</Hint> : null}
        {o.status === "placed" ? <Hint>{t("checklist.afterPayment")}</Hint> : null}
      </Panel>
      <Panel title={t("ship.title")} description={o.trackingNumber ? t("ship.sent", { carrier: o.carrier ?? "", tracking: o.trackingNumber, date: when(o.shippedAtUtc) }) : t("ship.lead")}
        actions={
          <>
            {o.actions.includes("pack") ? <Button variant="secondary" disabled={busy} icon={<Package className="size-4" />} onClick={() => void post("pack", {})}>{t("ship.pack")}</Button> : null}
            {o.actions.includes("ship") ? <Button disabled={busy} icon={<Truck className="size-4" />} onClick={() => setShipping(true)}>{t("ship.ship")}</Button> : null}
            {o.actions.includes("deliver") ? <Button disabled={busy} icon={<CircleCheck className="size-4" />} onClick={() => void post("deliver", {})}>{t("ship.deliver")}</Button> : null}
          </>
        }>
        <Facts items={[[t("ship.carrier"), o.carrier], [t("ship.tracking"), o.trackingNumber], [t("ship.shipped"), when(o.shippedAtUtc)], [t("ship.delivered"), when(o.deliveredAtUtc)]]} />
      </Panel>
      <Panel title={t("print.panelTitle")} description={t("print.panelLead")}>
        <div className="flex flex-wrap gap-2">
          {([["receipt", FileText, t("print.receiptLink")], ["packing-slip", Printer, t("print.slipLink")]] as const).map(([doc, Icon, label]) => (
            <a key={doc} href={`/${locale}/shop/orders/${o.id}/${doc}`} target="_blank" rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 hover:bg-[var(--muted)]" style={{ fontSize: 13, fontWeight: 600, borderColor: "var(--border)" }}>
              <Icon className="size-4" aria-hidden />{label}
            </a>
          ))}
        </div>
      </Panel>
      {shipping ? <ShipDrawer order={o} onClose={() => setShipping(false)} /> : null}
    </div>
  );
}

/** Staff weigh the parcel, check the day's postal rate and set the real shipping cost; the customer then gets the final total and how to pay. */
function ConfirmShipping({ order: o, change = false }: { order: OrderDetail; change?: boolean }) {
  const t = useTranslations("shop");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [cost, setCost] = useState((o.shippingCents / 100).toFixed(2));
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const cents = /^\d{1,4}([.,]\d{1,2})?$/.test(cost.trim()) ? Math.round(Number(cost.trim().replace(",", ".")) * 100) : null;
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (cents === null) { setErrors({ shippingCents: [t("confirm.costInvalid")] }); return; }
    setBusy(true);
    const result = await sendJson(`/api/shop/orders/${o.id}/shipping`, { version: o.version, shippingCents: cents, note });
    setBusy(false);
    if (result.success) { toast.success(result.message); setOpen(false); router.refresh(); } else { setErrors(result.errors ?? {}); toast.error(result.message); }
  }
  return (
    <>
      <Button variant={change ? "ghost" : "primary"} icon={<Scale className="size-4" />} onClick={() => setOpen(true)}>{change ? t("confirm.change") : t("confirm.button")}</Button>
      {open ? (
        <FormDrawer onClose={() => setOpen(false)} title={t("confirm.title")} subtitle={t("confirm.lead", { name: o.name })} icon={<Scale className="size-4" />} width={520}
          onSubmit={submit} submitLabel={busy ? t("saving") : t("confirm.submit", { name: o.name.split(" ")[0] ?? o.name })} cancelLabel={t("cancel")} pending={busy} submitDisabled={!cost.trim()}>
          <FormSection title={t("confirm.parcel")}>
            <Facts items={[
              [t("confirm.to"), `${flag(o.address.country)} ${o.address.country}`],
              [t("confirm.method"), t(`method.${o.method}`)],
              [t("confirm.weight"), grams(o.weightGrams)],
              [t("confirm.estimate"), money(o.shippingCents)],
            ]} />
            <Hint>{t("confirm.weightHint")}</Hint>
          </FormSection>
          <FormSection title={t("confirm.today")}>
            <Field label={t("confirm.cost")} name="shippingCents" value={cost} onChange={(v) => { setCost(v); setErrors({}); }} inputMode="decimal" placeholder="42.00" autoFocus
              hint={cents === null ? t("confirm.costHint") : t("confirm.newTotal", { total: money(o.subtotalCents + cents), due: money(Math.max(0, o.subtotalCents + cents - o.paidCents)) })} error={errors.shippingCents?.[0]} />
            <FormField label={t("confirm.note")} htmlFor="confirm-note" hint={t("confirm.noteHint")} error={errors.note?.[0]}>
              <Textarea id="confirm-note" rows={3} maxLength={500} value={note} placeholder={t("confirm.notePlaceholder")} onChange={(e) => setNote(e.target.value)} />
            </FormField>
          </FormSection>
        </FormDrawer>
      ) : null}
    </>
  );
}

function ShipDrawer({ order: o, onClose }: { order: OrderDetail; onClose: () => void }) {
  const t = useTranslations("shop");
  const router = useRouter();
  const [carrier, setCarrier] = useState(o.method === "express" ? "DHL Express" : "EMS (Ethiopian Postal Service)");
  const [tracking, setTracking] = useState("");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const result = await sendJson(`/api/shop/orders/${o.id}/ship`, { version: o.version, carrier, trackingNumber: tracking });
    setBusy(false);
    if (result.success) { toast.success(result.message); onClose(); router.refresh(); } else { setErrors(result.errors ?? {}); toast.error(result.message); }
  }
  return (
    <FormDrawer onClose={onClose} title={t("ship.drawerTitle")} subtitle={t("ship.drawerLead", { name: o.name })} icon={<Truck className="size-4" />} width={520}
      onSubmit={submit} submitLabel={busy ? t("saving") : t("ship.ship")} cancelLabel={t("cancel")} pending={busy} submitDisabled={!carrier.trim() || !tracking.trim()}>
      <FormSection title={t("ship.parcel")}>
        <Grid min={200}>
          <Field label={t("ship.carrier")} name="carrier" value={carrier} onChange={setCarrier} maxLength={40} placeholder="DHL Express" error={errors.carrier?.[0]} />
          <Field label={t("ship.tracking")} name="tracking" value={tracking} onChange={setTracking} maxLength={60} placeholder="JD014600003828" error={errors.trackingNumber?.[0]} />
        </Grid>
      </FormSection>
    </FormDrawer>
  );
}

function HistoryPanel({ order: o }: { order: OrderDetail }) {
  const t = useTranslations("shop");
  return (
    <Panel title={t("order.tabs.history")}>
      <ol className="flex flex-col" style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {o.history.map((h, i) => (
          <li key={`${h.atUtc}-${i}`} className="flex gap-3 pb-4">
            <span aria-hidden className="mt-1 flex size-3 shrink-0 rounded-full" style={{ background: i === 0 ? "var(--primary)" : "var(--border)" }} />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-2"><StatusBadge status={badge(h.to)} label={t(`status.${h.to}`)} /><time style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{when(h.atUtc)}</time></span>
              <span style={{ fontSize: 12.5, color: "var(--muted-foreground)" }}>{h.byName ?? (h.from ? t("order.automatic") : t("order.fromShop"))}{h.reason ? ` · ${h.reason}` : ""}</span>
            </span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
