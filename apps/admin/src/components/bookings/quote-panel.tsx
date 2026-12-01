"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Plus, Send, Trash2, Wand2 } from "lucide-react";
import { Button, DateField, FormDrawer, FormField, FormSection, Input } from "@lalibela/ui";
import { day, money, party, type BookingDetail, type QuoteDraft } from "@/lib/bookings";
import { Alert } from "../form-bits";
import { Grid, NumberField, SelectField, TextAreaField } from "../kit";
import { sendJson } from "../post-json";
import { Panel } from "./booking-detail";
import type { TourOption } from "./booking-list";

interface LineInput { key: number; description: string; quantity: string; unit: string }

const toCents = (dollars: string) => Math.round((Number(dollars.replace(/,/g, "")) || 0) * 100);
const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const today = () => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);

/** The quotes sent, newest first, and the builder for the next one (docs/modules/bookings/workflows.md#send-a-quote). */
export function QuotePanel({ booking: b, tours, canQuote, instructionsSet }: { booking: BookingDetail; tours: TourOption[]; canQuote: boolean; instructionsSet: boolean }) {
  const t = useTranslations("bookings");
  const { locale } = useParams<{ locale: string }>();
  const [building, setBuilding] = useState(false);
  const latest = b.quotes[0];
  return (
    <div className="flex flex-col gap-4">
      {canQuote && !instructionsSet ? (
        <Alert kind="info">{t("quote.needsInstructions")} <Link href={`/${locale}/travel/settings?tab=payments`} style={{ fontWeight: 600, textDecoration: "underline" }}>{t("quote.setInstructions")}</Link></Alert>
      ) : null}
      <Panel title={t("tabs.quote")} description={latest ? t("quote.sentLead", { n: latest.number, date: day(latest.sentAtUtc.slice(0, 10)), validUntil: day(latest.validUntil) }) : t("quote.noneLead")}
        actions={canQuote ? <Button icon={<Send className="size-4" />} disabled={!instructionsSet} onClick={() => setBuilding(true)}>{latest ? t("quote.replace") : t("quote.new")}</Button> : undefined}>
        {b.quotes.length === 0 ? <p style={{ margin: 0, fontSize: 13, color: "var(--muted-foreground)" }}>{t("quote.none")}</p> : (
          <div className="flex flex-col gap-5">
            {b.quotes.map((q, i) => (
              <article key={q.id} className="flex flex-col gap-3" style={{ opacity: i === 0 ? 1 : 0.65 }}>
                <header className="flex flex-wrap items-baseline justify-between gap-2">
                  <strong style={{ fontSize: 13.5 }}>{t("quote.number", { n: q.number })}{i > 0 ? ` · ${t("quote.replaced")}` : ""}</strong>
                  <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{day(q.startDate)} – {day(q.endDate)} · {party(q.adults, q.children)} · {q.sentByName ?? ""}</span>
                </header>
                <table className="w-full" style={{ borderCollapse: "collapse", fontSize: 13 }}>
                  <tbody>
                    {q.lines.map((l, n) => (
                      <tr key={n} style={{ borderBottom: "1px solid var(--border)" }}>
                        <td style={{ padding: "8px 0" }}>{l.description}</td>
                        <td style={{ padding: "8px 8px", textAlign: "right", color: "var(--muted-foreground)", whiteSpace: "nowrap" }}>{l.quantity} × {money(l.unitCents)}</td>
                        <td style={{ padding: "8px 0", textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{money(l.totalCents)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr><td colSpan={2} style={{ padding: "8px 0", fontWeight: 700 }}>{t("total")}</td><td style={{ textAlign: "right", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{money(q.totalCents)}</td></tr>
                    <tr><td colSpan={2} style={{ padding: "2px 0", color: "var(--muted-foreground)" }}>{t("quote.depositOf", { percent: q.depositPercent })}</td><td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{money(q.depositCents)}</td></tr>
                  </tfoot>
                </table>
                {q.note ? <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted-foreground)", whiteSpace: "pre-wrap" }}>{q.note}</p> : null}
              </article>
            ))}
          </div>
        )}
      </Panel>
      {building ? <QuoteBuilder booking={b} tours={tours} onClose={() => setBuilding(false)} /> : null}
    </div>
  );
}

function QuoteBuilder({ booking: b, tours, onClose }: { booking: BookingDetail; tours: TourOption[]; onClose: () => void }) {
  const t = useTranslations("bookings");
  const router = useRouter();
  const last = b.quotes[0];
  let nextKey = 100;
  const [tourId, setTourId] = useState(last ? b.tourId ?? "" : b.tourId ?? "");
  const [start, setStart] = useState(last?.startDate ?? b.startDate ?? "");
  const [end, setEnd] = useState(last?.endDate ?? b.endDate ?? "");
  const [adults, setAdults] = useState(String(last?.adults ?? b.adults));
  const [children, setChildren] = useState(String(last?.children ?? b.children));
  const [lines, setLines] = useState<LineInput[]>(
    last ? last.lines.map((l, i) => ({ key: i, description: l.description, quantity: String(l.quantity), unit: (l.unitCents / 100).toString() })) : [],
  );
  const [deposit, setDeposit] = useState(String(last?.depositPercent ?? 30));
  const [validUntil, setValidUntil] = useState(addDays(today(), 14));
  const [note, setNote] = useState(last?.note ?? "");
  const [draftInfo, setDraftInfo] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function fromTour(id = tourId) {
    const q = new URLSearchParams({ adults, children, ...(id ? { tourId: id } : {}) });
    const res = await fetch(`/api/bookings/bookings/${b.id}/quote-draft?${q}`);
    const body = (await res.json().catch(() => null)) as { data?: QuoteDraft } | null;
    const draft = body?.data;
    if (!draft) return;
    setLines(draft.lines.map((l, i) => ({ key: Date.now() + i, description: l.description, quantity: String(l.quantity), unit: (l.unitCents / 100).toString() })));
    setDeposit(String(draft.depositPercent));
    if (start && draft.days > 0) setEnd(addDays(start, draft.days - 1));
    setDraftInfo(draft.priceOnRequest ? t("quote.priceOnRequest") : draft.tourTitle ? t("quote.fromTour", { tour: draft.tourTitle }) : null);
  }
  // A first quote starts from the tour's prices for the party; a replacement starts from the last quote.
  const started = useRef(Boolean(last));
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void fromTour();
  });

  const totals = lines.map((l) => (Number(l.quantity) || 0) * toCents(l.unit));
  const total = totals.reduce((a, x) => a + x, 0);
  const depositCents = Math.round((total * (Number(deposit) || 0)) / 100);
  const err = (k: string) => errors[k]?.[0];
  const setLine = (key: number, patch: Partial<LineInput>) => setLines((all) => all.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setFailure(null);
    const result = await sendJson(`/api/bookings/bookings/${b.id}/quotes`, {
      version: b.version, tourId: tourId || null, startDate: start || null, endDate: end || null, adults: Number(adults) || 0, children: Number(children) || 0,
      lines: lines.map((l) => ({ description: l.description, quantity: Number(l.quantity) || 0, unitCents: toCents(l.unit) })),
      depositPercent: Number(deposit) || 0, validUntil: validUntil || null, note: note || null,
    });
    setBusy(false);
    if (result.success) { toast.success(result.message); onClose(); router.refresh(); }
    else { setErrors(result.errors ?? {}); setFailure(result.message); }
  }

  return (
    <FormDrawer onClose={onClose} title={last ? t("quote.replaceTitle") : t("quote.newTitle")} subtitle={t("quote.builderLead", { email: b.email })}
      icon={<Send className="size-4" />} width={760} onSubmit={submit} submitLabel={busy ? t("saving") : t("quote.send", { total: money(total) })}
      cancelLabel={t("cancel")} pending={busy} submitDisabled={total <= 0}>
      {failure ? <Alert kind="error">{failure}</Alert> : null}
      <FormSection title={t("tripSection")}>
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1">
            <SelectField label={t("tour")} value={tourId} onChange={(id) => { setTourId(id); void fromTour(id); }}
              options={[{ value: "", label: t("privateTrip") }, ...tours.map((x) => ({ value: x.id, label: x.title }))]} />
          </div>
          <Button type="button" variant="secondary" icon={<Wand2 className="size-4" />} onClick={() => void fromTour()}>{t("quote.usePrices")}</Button>
        </div>
        {draftInfo ? <p style={{ margin: 0, fontSize: 12, color: "var(--muted-foreground)" }}>{draftInfo}</p> : null}
        <Grid min={150}>
          <FormField label={t("startDate")} htmlFor="quote-start" error={err("startDate")}>
            <DateField id="quote-start" value={start} min={today()} onChange={setStart} invalid={Boolean(err("startDate"))} />
          </FormField>
          <FormField label={t("endDate")} htmlFor="quote-end" error={err("endDate")}>
            <DateField id="quote-end" value={end} min={start || today()} onChange={setEnd} invalid={Boolean(err("endDate"))} />
          </FormField>
          <NumberField label={t("adults")} value={adults} onChange={setAdults} min={1} max={30} error={err("adults")} />
          <NumberField label={t("children")} value={children} onChange={setChildren} min={0} max={20} error={err("children")} />
        </Grid>
      </FormSection>
      <FormSection title={t("quote.lines")}>
        {err("lines") ? <p role="alert" style={{ margin: 0, fontSize: 12.5, color: "var(--destructive)" }}>{err("lines")}</p> : null}
        <div className="flex flex-col gap-2">
          <div className="hidden gap-2 sm:grid" style={{ gridTemplateColumns: "minmax(0,1fr) 70px 120px 110px 36px", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--muted-foreground)" }}>
            <span>{t("quote.description")}</span><span>{t("quote.qty")}</span><span>{t("quote.unit")}</span><span style={{ textAlign: "right" }}>{t("quote.lineTotal")}</span><span />
          </div>
          {lines.map((l, i) => (
            <div key={l.key} className="grid items-start gap-2" style={{ gridTemplateColumns: "minmax(0,1fr) 70px 120px 110px 36px" }}>
              <Input aria-label={t("quote.description")} value={l.description} maxLength={200} placeholder={t("quote.descriptionPlaceholder")}
                onChange={(e) => setLine(l.key, { description: e.target.value })} invalid={Boolean(err(`lines.${i}.description`))} />
              <Input aria-label={t("quote.qty")} type="number" min={1} max={100} placeholder="1" value={l.quantity} onChange={(e) => setLine(l.key, { quantity: e.target.value })} invalid={Boolean(err(`lines.${i}.quantity`))} />
              <Input aria-label={t("quote.unit")} inputMode="decimal" value={l.unit} placeholder="0" onChange={(e) => setLine(l.key, { unit: e.target.value })} invalid={Boolean(err(`lines.${i}.unitCents`))} />
              <span className="pt-2 text-right" style={{ fontSize: 13, fontVariantNumeric: "tabular-nums" }}>{money(totals[i] ?? 0)}</span>
              <button type="button" aria-label={t("quote.removeLine")} className="mt-1 flex size-8 items-center justify-center rounded-lg hover:bg-[var(--muted)]"
                onClick={() => setLines((all) => all.filter((x) => x.key !== l.key))}><Trash2 className="size-4" style={{ color: "var(--muted-foreground)" }} /></button>
            </div>
          ))}
          <div>
            <Button type="button" variant="ghost" icon={<Plus className="size-4" />}
              onClick={() => setLines((all) => [...all, { key: Date.now() + nextKey++, description: "", quantity: "1", unit: "" }])}>{t("quote.addLine")}</Button>
          </div>
        </div>
        <div className="flex flex-col gap-1 rounded-xl p-4" style={{ background: "var(--secondary)", fontSize: 13 }}>
          <div className="flex justify-between"><span>{t("total")}</span><strong style={{ fontVariantNumeric: "tabular-nums" }}>{money(total)}</strong></div>
          <div className="flex justify-between"><span>{t("quote.depositOf", { percent: Number(deposit) || 0 })}</span><span style={{ fontVariantNumeric: "tabular-nums" }}>{money(depositCents)}</span></div>
          <div className="flex justify-between" style={{ color: "var(--muted-foreground)" }}><span>{t("quote.balanceDue", { date: start ? day(addDays(start, -30) > today() ? addDays(start, -30) : today()) : "—" })}</span><span style={{ fontVariantNumeric: "tabular-nums" }}>{money(total - depositCents)}</span></div>
        </div>
      </FormSection>
      <FormSection title={t("quote.terms")}>
        <Grid min={180}>
          <NumberField label={t("quote.depositPercent")} value={deposit} onChange={setDeposit} min={10} max={100} error={err("depositPercent")} />
          <FormField label={t("quote.validUntil")} htmlFor="quote-valid" error={err("validUntil")} hint={t("quote.validHint")}>
            <DateField id="quote-valid" value={validUntil} min={today()} max={addDays(today(), 90)} onChange={setValidUntil} invalid={Boolean(err("validUntil"))} />
          </FormField>
        </Grid>
        <TextAreaField label={t("quote.note")} value={note} onChange={setNote} rows={3} placeholder={t("ph.quoteNote")} hint={t("quote.noteHint")} error={err("note")} />
      </FormSection>
    </FormDrawer>
  );
}
