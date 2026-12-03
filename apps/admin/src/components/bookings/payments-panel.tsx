"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Check as CheckIcon, Plus, RotateCcw, X } from "lucide-react";
import { Button, DateField, FormDrawer, FormField, FormSection, Modal, StatusBadge, Textarea } from "@lalibela/ui";
import { CURRENCIES, day, money, PAYMENT_METHODS, type Ledger, type Payment } from "@/lib/bookings";
import { Alert, Field } from "../form-bits";
import { Grid, Hint, SelectField, TextAreaField } from "../kit";
import { sendJson } from "../post-json";
import { Panel } from "./booking-detail";

const today = () => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);

/** What the traveller owes and has paid, and recording money received or given back (docs/modules/payments/workflows.md). */
/** Who the money is for: a booking or a shop order. `closed` when no more payments are expected (cancelled, declined). */
export interface PaymentOwner { type: "booking" | "order"; id: string; reference: string; closed: boolean }
export interface PaymentCan { payView: boolean; payRecord: boolean; payConfirm: boolean }

export function PaymentsPanel({ owner: b, ledger, can }: { owner: PaymentOwner; ledger: Ledger | null; can: PaymentCan }) {
  const t = useTranslations("bookings");
  const router = useRouter();
  const [recording, setRecording] = useState<"payment" | "refund" | null>(null);
  const [rejecting, setRejecting] = useState<Payment | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  if (!ledger) return <Alert kind="error">{t("pay.unavailable")}</Alert>;
  const hasRequests = ledger.requests.length > 0;
  const open = !b.closed;

  async function confirm(p: Payment) {
    setBusy(true);
    const result = await sendJson(`/api/payments/payments/${p.id}/confirm`, {});
    setBusy(false);
    if (result.success) { toast.success(result.message); router.refresh(); } else toast.error(result.message);
  }
  async function reject() {
    if (!rejecting) return;
    setBusy(true);
    const result = await sendJson(`/api/payments/payments/${rejecting.id}/reject`, { reason });
    setBusy(false);
    if (result.success) { toast.success(result.message); setRejecting(null); setReason(""); router.refresh(); } else toast.error(result.message);
  }

  return (
    <div className="flex flex-col gap-4">
      <Panel title={t("pay.owed")} description={hasRequests ? t("pay.owedLead", { owner: b.type }) : t("pay.noRequests", { owner: b.type })}>
        {hasRequests ? (
          <ul className="grid gap-3" style={{ listStyle: "none", margin: 0, padding: 0, gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
            {ledger.requests.map((r) => (
              <li key={r.id} className="flex flex-col gap-1 rounded-xl border p-4" style={{ borderColor: "var(--border)", opacity: r.status === "cancelled" ? 0.55 : 1 }}>
                <span className="flex items-center justify-between gap-2">
                  <strong style={{ fontSize: 13 }}>{t(`pay.kind.${r.kind}`)}</strong>
                  <StatusBadge status={r.status} label={t(`pay.requestStatus.${r.status}`)} />
                </span>
                <span style={{ fontSize: 18, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{money(r.amountUsdCents)}</span>
                <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{t("pay.dueOn", { date: day(r.dueOn) })}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </Panel>
      <Panel title={t("pay.received")} description={t("pay.receivedLead", { limit: money(ledger.confirmAboveUsdCents) })}
        actions={can.payRecord && hasRequests && open ? (
          <>
            <Button icon={<Plus className="size-4" />} onClick={() => setRecording("payment")}>{t("pay.record")}</Button>
            {ledger.paidUsdCents > 0 ? <Button variant="secondary" icon={<RotateCcw className="size-4" />} onClick={() => setRecording("refund")}>{t("pay.refund")}</Button> : null}
          </>
        ) : undefined}>
        {ledger.payments.length === 0 ? <p style={{ margin: 0, fontSize: 13, color: "var(--muted-foreground)" }}>{t("pay.none")}</p> : (
          <div className="overflow-x-auto">
            <table className="w-full" style={{ borderCollapse: "collapse", fontSize: 13, minWidth: 640 }}>
              <thead>
                <tr style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--muted-foreground)", textAlign: "left" }}>
                  <th style={{ padding: "6px 8px 6px 0" }}>{t("pay.date")}</th><th style={{ padding: 6 }}>{t("pay.what")}</th>
                  <th style={{ padding: 6, textAlign: "right" }}>{t("pay.amount")}</th><th style={{ padding: 6 }}>{t("pay.status")}</th><th style={{ padding: 6 }} />
                </tr>
              </thead>
              <tbody>
                {ledger.payments.map((p) => (
                  <tr key={p.id} style={{ borderTop: "1px solid var(--border)", verticalAlign: "top" }}>
                    <td style={{ padding: "10px 8px 10px 0", whiteSpace: "nowrap" }}>{day(p.receivedOn)}</td>
                    <td style={{ padding: 10 }}>
                      <span className="flex flex-col gap-0.5">
                        <span style={{ fontWeight: 600 }}>{p.kind === "refund" ? t("pay.refundLabel") : t(`pay.method.${p.method}`)}</span>
                        <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>
                          {p.reference ? <span style={{ fontFamily: "var(--font-mono)" }}>{p.reference}</span> : null}{p.recordedByName ? ` · ${t("pay.by", { name: p.recordedByName })}` : ""}
                          {p.confirmedByName ? ` · ${t("pay.confirmedBy", { name: p.confirmedByName })}` : ""}
                        </span>
                        {p.note ? <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{p.note}</span> : null}
                        {p.rejectReason ? <span style={{ fontSize: 12, color: "var(--destructive)" }}>{p.rejectReason}</span> : null}
                      </span>
                    </td>
                    <td style={{ padding: 10, textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", color: p.kind === "refund" ? "var(--destructive)" : undefined }}>
                      <span className="flex flex-col">
                        <span style={{ fontWeight: 600 }}>{p.kind === "refund" ? "− " : ""}{money(p.amountUsdCents)}</span>
                        {p.currency !== "USD" ? <span style={{ fontSize: 11.5, color: "var(--muted-foreground)" }}>{money(p.amountCents, p.currency)} @ {p.rateToUsd}</span> : null}
                      </span>
                    </td>
                    <td style={{ padding: 10 }}><StatusBadge status={p.status} label={t(`pay.paymentStatus.${p.status}`)} /></td>
                    <td style={{ padding: "10px 0", textAlign: "right", whiteSpace: "nowrap" }}>
                      {p.status === "awaiting_confirmation" && can.payConfirm ? (
                        <span className="inline-flex gap-1">
                          <Button size="sm" icon={<CheckIcon className="size-4" />} disabled={busy} onClick={() => void confirm(p)}>{t("pay.confirm")}</Button>
                          <Button size="sm" variant="ghost" icon={<X className="size-4" />} disabled={busy} onClick={() => setRejecting(p)}>{t("pay.reject")}</Button>
                        </span>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {ledger.awaitingUsdCents > 0 && !can.payConfirm ? <Hint>{t("pay.awaitingHint")}</Hint> : null}
      </Panel>
      {recording ? <RecordDrawer owner={b} kind={recording} ledger={ledger} onClose={() => setRecording(null)} /> : null}
      <Modal open={rejecting !== null} onClose={() => setRejecting(null)} title={t("pay.rejectTitle")}>
        <div className="flex flex-col gap-3">
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5 }}>{t("pay.rejectText", { owner: b.type, amount: rejecting ? money(rejecting.amountUsdCents) : "" })}</p>
          <FormField label={t("reason")} htmlFor="reject-reason"><Textarea id="reject-reason" rows={3} placeholder={t("ph.rejectReason")} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} autoFocus /></FormField>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRejecting(null)}>{t("back")}</Button>
            <Button variant="danger" disabled={busy || !reason.trim()} onClick={() => void reject()}>{t("pay.reject")}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function RecordDrawer({ owner: b, kind, ledger, onClose }: { owner: PaymentOwner; kind: "payment" | "refund"; ledger: Ledger; onClose: () => void }) {
  const t = useTranslations("bookings");
  const router = useRouter();
  const nextDue = ledger.requests.find((r) => r.status === "open");
  const [amount, setAmount] = useState(kind === "payment" && nextDue ? (nextDue.amountUsdCents / 100).toString() : "");
  const [currency, setCurrency] = useState("USD");
  const [rate, setRate] = useState("");
  const [method, setMethod] = useState("bank_transfer");
  const [reference, setReference] = useState("");
  const [received, setReceived] = useState(today());
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const cents = Math.round((Number(amount.replace(/,/g, "")) || 0) * 100);
  const usd = currency === "USD" ? cents : Math.round(cents * (Number(rate) || 0));
  const err = (k: string) => errors[k]?.[0];

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setFailure(null);
    const body = {
      ownerType: b.type, ownerId: b.id, amountCents: cents, currency, rateToUsd: currency === "USD" ? null : Number(rate) || null, method,
      reference: reference || null, receivedOn: received || null, ...(kind === "payment" ? { note: note || null } : { reason: note || null }),
    };
    const result = await sendJson(`/api/payments/${kind === "payment" ? "payments" : "refunds"}`, body);
    setBusy(false);
    if (result.success) { toast.success(result.message); onClose(); router.refresh(); }
    else { setErrors(result.errors ?? {}); setFailure(result.message); }
  }

  return (
    <FormDrawer onClose={onClose} title={kind === "payment" ? t("pay.recordTitle") : t("pay.refundTitle")}
      subtitle={kind === "payment" ? t("pay.recordLead", { owner: b.type, reference: b.reference }) : t("pay.refundLead", { paid: money(ledger.paidUsdCents) })}
      icon={kind === "payment" ? <Plus className="size-4" /> : <RotateCcw className="size-4" />} width={560}
      onSubmit={submit} submitLabel={busy ? t("saving") : kind === "payment" ? t("pay.recordSubmit", { amount: money(usd) }) : t("pay.refundSubmit", { amount: money(usd) })}
      cancelLabel={t("cancel")} pending={busy} submitDisabled={cents <= 0} destructive={kind === "refund"}>
      {failure && Object.keys(errors).length === 0 ? <Alert kind="error">{failure}</Alert> : null}
      <FormSection title={t("pay.money")}>
        <Grid min={150}>
          <Field label={t("pay.amount")} name="amount" inputMode="decimal" value={amount} onChange={setAmount} placeholder="900" error={err("amountCents")} />
          <SelectField label={t("pay.currency")} value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c, label: c }))} error={err("currency")} />
          {currency !== "USD" ? <Field label={t("pay.rate", { currency })} name="rate" inputMode="decimal" value={rate} onChange={setRate} placeholder={currency === "ETB" ? "0.0071" : "1.08"} hint={t("pay.rateHint")} error={err("rateToUsd")} /> : null}
        </Grid>
        {currency !== "USD" && usd > 0 ? <Hint>{t("pay.inUsd", { amount: money(usd) })}</Hint> : null}
        {kind === "payment" && usd >= ledger.confirmAboveUsdCents ? <Alert kind="info">{t("pay.needsConfirmation", { limit: money(ledger.confirmAboveUsdCents) })}</Alert> : null}
      </FormSection>
      <FormSection title={t("pay.how")}>
        <Grid min={180}>
          <SelectField label={t("pay.methodLabel")} value={method} onChange={setMethod} options={PAYMENT_METHODS.map((m) => ({ value: m, label: t(`pay.method.${m}`) }))} error={err("method")} />
          <FormField label={t("pay.receivedOn")} htmlFor="pay-received" error={err("receivedOn")}>
            <DateField id="pay-received" value={received} max={today()} onChange={setReceived} invalid={Boolean(err("receivedOn"))} />
          </FormField>
        </Grid>
        <Field label={t("pay.reference")} name="reference" value={reference} onChange={setReference} maxLength={80} placeholder="FT26335XYZ12" hint={t("pay.referenceHint")} error={err("reference")} />
        <TextAreaField label={kind === "payment" ? t("pay.note") : t("pay.why")} value={note} onChange={setNote} rows={3} placeholder={kind === "payment" ? t("ph.paymentNote") : t("ph.refundReason")} error={err("note")} />
      </FormSection>
    </FormDrawer>
  );
}
