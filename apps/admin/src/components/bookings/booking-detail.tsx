"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Ban, CalendarCheck, CircleCheck, Mail, MessageCircle, Pencil, Phone, XCircle } from "lucide-react";
import { Button, DateField, FormDrawer, FormField, FormSection, Modal, StatusBadge, Textarea } from "@lalibela/ui";
import { LOCALES } from "@/lib/catalog";
import { day, flag, money, party, type BookingDetail, type Ledger } from "@/lib/bookings";
import { Field } from "../form-bits";
import { Check, Grid, NumberField, SelectField, TextAreaField } from "../kit";
import { sendJson } from "../post-json";
import { Tabbed } from "../shell/tabbed";
import { Progress, type TourOption } from "./booking-list";
import { QuotePanel } from "./quote-panel";
import { PaymentsPanel } from "./payments-panel";
import { TravellersPanel } from "./travellers-panel";

export interface BookingCan { manage: boolean; quote: boolean; payView: boolean; payRecord: boolean; payConfirm: boolean }

/** One enquiry or booking: everything about it on one page, with the next step at hand (docs/modules/bookings/workflows.md). */
export function BookingView({ booking, destinationNames, ledger, instructionsSet, tours, can }: {
  booking: BookingDetail; destinationNames: string[]; ledger: Ledger | null; instructionsSet: boolean; tours: TourOption[]; can: BookingCan;
}) {
  const t = useTranslations("bookings");
  const b = booking;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0">
        <Tabbed label={t("tabs.label")} idPrefix="booking" tabs={[
          { key: "overview", label: t("tabs.overview"), content: <OverviewPanel booking={b} destinationNames={destinationNames} tours={tours} canEdit={b.actions.includes("edit")} /> },
          { key: "quote", label: b.quotes.length ? t("tabs.quoteN", { n: b.quotes.length }) : t("tabs.quote"),
            content: <QuotePanel booking={b} tours={tours} canQuote={b.actions.includes("quote")} instructionsSet={instructionsSet} /> },
          ...(can.payView ? [{ key: "payments", label: t("tabs.payments"), content: <PaymentsPanel owner={{ type: "booking", id: b.id, reference: b.reference, closed: b.status === "cancelled" || b.status === "declined" }} ledger={ledger} can={can} /> }] : []),
          { key: "travellers", label: b.travellers.length ? t("tabs.travellersN", { n: b.travellers.length }) : t("tabs.travellers"),
            content: <TravellersPanel booking={b} canEdit={can.manage && b.actions.includes("edit")} /> },
          { key: "history", label: t("tabs.history"), content: <HistoryPanel booking={b} /> },
        ]} />
      </div>
      <SummaryCard booking={b} ledger={ledger} />
    </div>
  );
}

const card = { background: "var(--card)", borderColor: "var(--border)" } as const;

export function Panel({ title, description, actions, children }: { title: string; description?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border p-5" style={card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{title}</h2>
          {description ? <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted-foreground)", lineHeight: 1.5 }}>{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", margin: 0 }}>
      {items.map(([label, value]) => (
        <div key={label} className="flex min-w-0 flex-col gap-0.5">
          <dt style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", color: "var(--muted-foreground)" }}>{label}</dt>
          <dd style={{ margin: 0, fontSize: 13.5, overflowWrap: "anywhere" }}>{value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

function whatsApp(phone: string) {
  return `https://wa.me/${phone.replace(/[^0-9]/g, "")}`;
}

/** The right-hand card: where the booking stands, the money, how to reach the traveller and the next step. */
function SummaryCard({ booking: b, ledger }: { booking: BookingDetail; ledger: Ledger | null }) {
  const t = useTranslations("bookings");
  const router = useRouter();
  const [action, setAction] = useState<"cancel" | "decline" | "confirm" | "complete" | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const awaiting = ledger?.awaitingUsdCents ?? 0;
  const due = Math.max(0, b.totalCents - b.paidCents);

  async function run() {
    if (!action) return;
    setBusy(true); setError(null);
    const result = await sendJson(`/api/bookings/bookings/${b.id}/${action}`, { version: b.version, reason: reason.trim() || null });
    setBusy(false);
    if (result.success) { toast.success(result.message); setAction(null); setReason(""); router.refresh(); }
    else setError(result.message);
  }

  const needsReason = action === "cancel" || action === "decline";
  return (
    <aside className="flex flex-col gap-4 xl:sticky xl:top-14">
      <section className="flex flex-col gap-4 rounded-2xl border p-5" style={card}>
        <div className="flex items-center justify-between gap-2">
          <span style={{ fontFamily: "var(--font-mono)", fontSize: 13, fontWeight: 600 }}>{b.reference}</span>
          <StatusBadge status={b.status} label={t(`status.${b.status}`)} />
        </div>
        <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted-foreground)", lineHeight: 1.5 }}>{t(`next.${b.status}`)}</p>
        {b.totalCents > 0 ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between"><span style={{ fontSize: 12.5, color: "var(--muted-foreground)" }}>{t("total")}</span><strong style={{ fontSize: 18, fontVariantNumeric: "tabular-nums" }}>{money(b.totalCents)}</strong></div>
            <Progress value={b.paidCents} max={b.totalCents} />
            <dl className="grid grid-cols-2 gap-2" style={{ margin: 0, fontSize: 12.5 }}>
              <div><dt style={{ color: "var(--muted-foreground)" }}>{t("paid")}</dt><dd style={{ margin: 0, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{money(b.paidCents)}</dd></div>
              <div><dt style={{ color: "var(--muted-foreground)" }}>{t("due")}</dt><dd style={{ margin: 0, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{money(due)}</dd></div>
              <div><dt style={{ color: "var(--muted-foreground)" }}>{t("deposit")}</dt><dd style={{ margin: 0, fontVariantNumeric: "tabular-nums" }}>{money(b.depositCents)}</dd></div>
              {awaiting > 0 ? <div><dt style={{ color: "#b45309" }}>{t("awaiting")}</dt><dd style={{ margin: 0, fontVariantNumeric: "tabular-nums", color: "#b45309" }}>{money(awaiting)}</dd></div> : null}
            </dl>
          </div>
        ) : null}
        <div className="flex flex-col gap-2">
          {b.actions.includes("confirm") ? <Button icon={<CalendarCheck className="size-4" />} onClick={() => setAction("confirm")}>{t("action.confirm")}</Button> : null}
          {b.actions.includes("complete") ? <Button icon={<CircleCheck className="size-4" />} onClick={() => setAction("complete")}>{t("action.complete")}</Button> : null}
          {b.actions.includes("decline") ? <Button variant="secondary" icon={<XCircle className="size-4" />} onClick={() => setAction("decline")}>{t("action.decline")}</Button> : null}
          {b.actions.includes("cancel") ? <Button variant="ghost" icon={<Ban className="size-4" />} onClick={() => setAction("cancel")}>{t("action.cancel")}</Button> : null}
        </div>
      </section>
      <section className="flex flex-col gap-3 rounded-2xl border p-5" style={card}>
        <h2 style={{ margin: 0, fontSize: 13, fontWeight: 700 }}>{flag(b.country)} {b.name}</h2>
        <a href={`mailto:${b.email}?subject=${encodeURIComponent(b.reference)}`} className="inline-flex items-center gap-2 hover:underline" style={{ fontSize: 13, color: "var(--primary)", overflowWrap: "anywhere" }}><Mail className="size-4 shrink-0" aria-hidden />{b.email}</a>
        {b.phone ? <a href={`tel:${b.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-2 hover:underline" style={{ fontSize: 13, color: "var(--primary)" }}><Phone className="size-4" aria-hidden />{b.phone}</a> : null}
        {b.phone ? <a href={whatsApp(b.phone)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:underline" style={{ fontSize: 13, color: "#1f8f4e" }}><MessageCircle className="size-4" aria-hidden />{t("whatsApp")}</a> : null}
        <p style={{ margin: 0, fontSize: 12, color: "var(--muted-foreground)" }}>{t("writesIn", { language: LOCALES.find((l) => l.code === b.locale)?.name ?? b.locale })}</p>
      </section>
      <Modal open={action !== null} onClose={() => { setAction(null); setError(null); }} title={action ? t(`confirmTitle.${action}`) : ""}>
        <div className="flex flex-col gap-3">
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55 }}>{action ? t(`confirmText.${action}`, { name: b.name, paid: money(b.paidCents) }) : ""}</p>
          {needsReason ? (
            <FormField label={t("reason")} htmlFor="booking-reason" hint={t(action === "cancel" ? "reasonHintCancel" : "reasonHintDecline")}>
              <Textarea id="booking-reason" rows={3} placeholder={t(action === "cancel" ? "ph.cancelReason" : "ph.declineReason")} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} autoFocus />
            </FormField>
          ) : null}
          {error ? <p role="alert" style={{ margin: 0, fontSize: 13, color: "var(--destructive)" }}>{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAction(null)}>{t("back")}</Button>
            <Button variant={needsReason ? "danger" : "primary"} disabled={busy || (needsReason && !reason.trim())} onClick={() => void run()}>
              {busy ? t("saving") : action ? t(`action.${action}`) : ""}
            </Button>
          </div>
        </div>
      </Modal>
    </aside>
  );
}

function OverviewPanel({ booking: b, destinationNames, tours, canEdit }: { booking: BookingDetail; destinationNames: string[]; tours: TourOption[]; canEdit: boolean }) {
  const t = useTranslations("bookings");
  const [editing, setEditing] = useState(false);
  const language = LOCALES.find((l) => l.code === b.locale)?.name ?? b.locale;
  return (
    <div className="flex flex-col gap-4">
      <Panel title={t("tripSection")} actions={canEdit ? <Button variant="secondary" icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>{t("edit.button")}</Button> : undefined}>
        <Facts items={[
          [t("tour"), b.tourTitle ? <span>{b.tourTitle}{b.tourCode ? <span style={{ color: "var(--muted-foreground)", fontFamily: "var(--font-mono)", fontSize: 12 }}> · {b.tourCode}</span> : null}</span> : t("privateTrip")],
          [t("dates"), b.startDate ? `${day(b.startDate)}${b.endDate ? ` – ${day(b.endDate)}` : ""}` : t("noDate")],
          [t("flexibleDates"), b.flexibleDates ? t("yes") : t("no")],
          [t("party"), party(b.adults, b.children)],
          [t("interests"), b.interests.length ? b.interests.map((i) => t(`interest.${i}`)).join(", ") : "—"],
          ...(b.source === "web_builder" ? [
            [t("builder.places"), destinationNames.length ? destinationNames.join(", ") : t("builder.suggest")],
            [t("builder.days"), b.days ? t("builder.daysValue", { count: b.days }) : "—"],
            [t("builder.budget"), b.budget ? t(`builder.budgetValue.${b.budget}`) : t("builder.notSaid")],
            [t("builder.comfort"), b.comfort ? t(`builder.comfortValue.${b.comfort}`) : "—"],
          ] as [string, string][] : []),
          [t("assigned"), b.assignedName ?? t("nobody")],
        ]} />
        {b.message ? (
          <blockquote style={{ margin: 0, padding: "12px 14px", borderLeft: "3px solid var(--lw-accent)", background: "var(--secondary)", borderRadius: 8, fontSize: 13.5, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{b.message}</blockquote>
        ) : null}
      </Panel>
      <Panel title={t("contact")}>
        <Facts items={[
          [t("name"), b.name], [t("email"), b.email], [t("phone"), b.phone], [t("country"), b.country ? `${flag(b.country)} ${b.country}` : null],
          [t("language"), language], [t("sourceLabel"), t(`source.${b.source}`)],
          [t("received"), new Date(b.createdAtUtc).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Addis_Ababa" })],
        ]} />
        {b.cancelReason ? <p style={{ margin: 0, fontSize: 13 }}><strong>{t("reason")}:</strong> {b.cancelReason}</p> : null}
      </Panel>
      {editing ? <EditDrawer booking={b} tours={tours} onClose={() => setEditing(false)} /> : null}
    </div>
  );
}

function EditDrawer({ booking: b, onClose }: { booking: BookingDetail; tours: TourOption[]; onClose: () => void }) {
  const t = useTranslations("bookings");
  const router = useRouter();
  const [v, setV] = useState({ name: b.name, email: b.email, phone: b.phone ?? "", country: b.country ?? "", locale: b.locale, startDate: b.startDate ?? "", message: b.message ?? "" });
  const [flexible, setFlexible] = useState(b.flexibleDates);
  const [adults, setAdults] = useState(String(b.adults));
  const [children, setChildren] = useState(String(b.children));
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const field = (k: keyof typeof v) => (value: string) => setV((x) => ({ ...x, [k]: value }));
  const err = (k: string) => errors[k]?.[0];

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setFailure(null);
    const result = await sendJson(`/api/bookings/bookings/${b.id}`, {
      version: b.version, ...v, phone: v.phone || null, country: v.country || null, startDate: v.startDate || null, message: v.message || null,
      flexibleDates: flexible, adults: Number(adults) || 0, children: Number(children) || 0, assignedTo: b.assignedTo,
    }, "PUT");
    setBusy(false);
    if (result.success) { toast.success(result.message); onClose(); router.refresh(); }
    else { setErrors(result.errors ?? {}); setFailure(result.message); }
  }

  return (
    <FormDrawer onClose={onClose} title={t("edit.title")} subtitle={t("edit.lead")} icon={<Pencil className="size-4" />} width={600}
      onSubmit={submit} submitLabel={busy ? t("saving") : t("save")} cancelLabel={t("cancel")} pending={busy}>
      {failure ? <p role="alert" style={{ margin: 0, color: "var(--destructive)", fontSize: 13 }}>{failure}</p> : null}
      <FormSection title={t("contact")}>
        <Grid min={220}>
          <Field label={t("name")} name="name" value={v.name} onChange={field("name")} maxLength={120} placeholder={t("ph.name")} error={err("name")} />
          <Field label={t("email")} name="email" type="email" value={v.email} onChange={field("email")} maxLength={254} placeholder={t("ph.email")} error={err("email")} />
          <Field label={t("phone")} name="phone" type="tel" value={v.phone} onChange={field("phone")} maxLength={20} placeholder={t("ph.phone")} error={err("phone")} />
          <Field label={t("country")} name="country" value={v.country} onChange={(x) => field("country")(x.toUpperCase())} maxLength={2} placeholder="DE" error={err("country")} />
          <SelectField label={t("language")} value={v.locale} onChange={field("locale")} options={LOCALES.map((l) => ({ value: l.code, label: l.name }))} hint={t("languageHint")} error={err("locale")} />
        </Grid>
      </FormSection>
      <FormSection title={t("tripSection")}>
        <Grid min={160}>
          <FormField label={t("startDate")} htmlFor="edit-start" error={err("startDate")}>
            <DateField id="edit-start" value={v.startDate} onChange={field("startDate")} invalid={Boolean(err("startDate"))} />
          </FormField>
          <NumberField label={t("adults")} value={adults} onChange={setAdults} min={1} max={30} error={err("adults")} />
          <NumberField label={t("children")} value={children} onChange={setChildren} min={0} max={20} error={err("children")} />
        </Grid>
        <Check label={t("flexibleDates")} checked={flexible} onChange={setFlexible} />
        <TextAreaField label={t("message")} value={v.message} onChange={field("message")} rows={4} placeholder={t("ph.message")} error={err("message")} />
      </FormSection>
    </FormDrawer>
  );
}

function HistoryPanel({ booking: b }: { booking: BookingDetail }) {
  const t = useTranslations("bookings");
  return (
    <Panel title={t("tabs.history")} description={t("historyLead")}>
      <ol className="flex flex-col" style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {b.history.map((h, i) => (
          <li key={`${h.atUtc}-${i}`} className="flex gap-3 pb-4" style={{ position: "relative" }}>
            <span aria-hidden className="mt-1 flex size-3 shrink-0 rounded-full" style={{ background: i === 0 ? "var(--primary)" : "var(--border)", boxShadow: "0 0 0 3px var(--card)" }} />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-2">
                <StatusBadge status={h.to} label={t(`status.${h.to}`)} />
                <time style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{new Date(h.atUtc).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Addis_Ababa" })}</time>
              </span>
              <span style={{ fontSize: 12.5, color: "var(--muted-foreground)" }}>{h.byName ?? (h.from ? t("automatic") : t("fromWebsite"))}{h.reason ? ` · ${h.reason}` : ""}</span>
            </span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

