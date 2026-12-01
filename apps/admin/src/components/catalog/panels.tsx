"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CalendarPlus, CircleCheck, CircleDashed, Plus, Trash2 } from "lucide-react";
import { AffixInput, Button, FormField, Input, Select, StatusBadge } from "@lalibela/ui";
import { DEPARTURE_STATUSES, dollars, parseCents, type Departure, type FestivalYear, type Prices, type PublishCheck, type RecordType } from "@/lib/catalog";
import { Check, ErrorText, Grid, Hint, IconButton, RowItem, RowList, Section } from "../kit";
import { useSave } from "./bits";

const cell = { padding: "10px 12px", borderBottom: "1px solid var(--border)", fontSize: 13, textAlign: "left" as const };
const head = { ...cell, fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase" as const, color: "var(--muted-foreground)", background: "var(--muted)" };

// ---- Prices ----------------------------------------------------------------------------------------

type TierRow = { min: number; max: string; price: string };

/** Per-person prices by group size, or price on request; single supplement and deposit. */
export function PricesForm({ id, version, prices, canEdit }: { id: string; version: string; prices: Prices; canEdit: boolean }) {
  const t = useTranslations("catalog");
  const save = useSave();
  const start = prices.tiers.length > 0
    ? prices.tiers.map((x) => ({ min: x.minTravellers, max: x.maxTravellers?.toString() ?? "", price: (x.priceCents / 100).toString() }))
    : prices.defaultBands.map((b) => ({ min: b.minTravellers, max: b.maxTravellers?.toString() ?? "", price: "" }));
  const [onRequest, setOnRequest] = useState(prices.priceOnRequest);
  const [rows, setRows] = useState<TierRow[]>(start);
  const [supplement, setSupplement] = useState(prices.singleSupplementCents ? (prices.singleSupplementCents / 100).toString() : "");
  const [deposit, setDeposit] = useState(prices.depositPercent?.toString() ?? "");
  const [local, setLocal] = useState<string | null>(null);

  // Each level starts after the one before, so only the largest group of each is typed.
  const normalise = (list: TierRow[]) => list.map((r, i) => ({ ...r, min: i === 0 ? 1 : Number(list[i - 1].max || 0) + 1, max: i === list.length - 1 ? "" : r.max }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLocal(null);
    const tiers = onRequest ? [] : normalise(rows).map((r) => ({ minTravellers: r.min, maxTravellers: r.max ? Number(r.max) : null, priceCents: parseCents(r.price) }));
    if (tiers.some((x) => x.priceCents === null)) { setLocal(t("prices.typePrice")); return; }
    await save.run(`/api/catalog/tours/${id}/prices`, {
      version, priceOnRequest: onRequest, tiers,
      singleSupplementCents: supplement.trim() ? parseCents(supplement) : null, depositPercent: deposit.trim() ? Number(deposit) : null,
    }, "PUT");
  }

  const shown = normalise(rows);
  return (
    <form className="flex flex-col gap-5" onSubmit={submit} noValidate>
      {save.feedback}
      <fieldset disabled={!canEdit} className="flex flex-col gap-5" style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
        <Section title={t("prices.tiers")} description={t("prices.lead")}>
          <Check label={t("prices.onRequest")} checked={onRequest} onChange={setOnRequest} />
          {!onRequest ? (
            <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--border)" }}>
              <table className="w-full" style={{ borderCollapse: "collapse", minWidth: 480 }}>
                <thead><tr><th scope="col" style={head}>{t("prices.group")}</th><th scope="col" style={head}>{t("prices.upTo")}</th><th scope="col" style={head}>{t("prices.perPerson")}</th><th scope="col" style={{ ...head, width: 48 }}><span className="sr-only">{t("remove")}</span></th></tr></thead>
                <tbody>
                  {shown.map((r, i) => (
                    <tr key={i}>
                      <td style={{ ...cell, fontWeight: 600 }}>{i === shown.length - 1 ? t("prices.andMore", { min: r.min }) : r.min}</td>
                      <td style={cell}>
                        {i === shown.length - 1 ? <span style={{ color: "var(--muted-foreground)" }}>—</span> : (
                          <Input aria-label={t("prices.upToFor", { min: r.min })} type="number" min={r.min} max={60} placeholder={String(r.min)} value={r.max} style={{ maxWidth: 110 }}
                            onChange={(e) => setRows((all) => all.map((x, j) => (j === i ? { ...x, max: e.target.value } : x)))} />
                        )}
                      </td>
                      <td style={cell}>
                        <div style={{ maxWidth: 180 }}>
                          <AffixInput prefix="$" aria-label={t("prices.priceFor", { min: r.min })} inputMode="decimal" value={r.price} placeholder="0"
                            onChange={(e) => setRows((all) => all.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} />
                        </div>
                      </td>
                      <td style={cell}>{shown.length > 1 ? <IconButton label={t("remove")} danger onClick={() => setRows((all) => all.filter((_, j) => j !== i))}><Trash2 className="size-3.5" /></IconButton> : null}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Hint>{t("prices.rules")}</Hint>
            {!onRequest && rows.length < 10 && canEdit ? (
              <Button variant="secondary" icon={<Plus className="size-4" />}
                onClick={() => setRows((all) => [...all.slice(0, -1), { ...all[all.length - 1], max: String(Number(shown[shown.length - 1].min)) }, { min: 0, max: "", price: "" }])}>
                {t("prices.addTier")}
              </Button>
            ) : null}
          </div>
          <ErrorText text={local ?? save.error("tiers")} />
        </Section>
        <Section title={t("prices.extras")}>
          <Grid min={220}>
            <FormField label={t("prices.supplement")} error={save.error("singleSupplementCents")}>
              <AffixInput prefix="$" inputMode="decimal" placeholder="0.00" value={supplement} onChange={(e) => setSupplement(e.target.value)} />
            </FormField>
            <FormField label={t("prices.deposit")} hint={t("prices.depositHint")} error={save.error("depositPercent")}>
              <AffixInput suffix="%" type="number" min={10} max={100} value={deposit} placeholder="30" onChange={(e) => setDeposit(e.target.value)} />
            </FormField>
          </Grid>
        </Section>
      </fieldset>
      {canEdit ? <div className="flex justify-end"><Button type="submit" size="md" disabled={save.busy}>{save.busy ? t("saving") : t("prices.save")}</Button></div> : null}
    </form>
  );
}

// ---- Departures ------------------------------------------------------------------------------------

function SeatsBar({ d }: { d: Departure }) {
  const pct = d.seats > 0 ? Math.round((d.seatsHeld / d.seats) * 100) : 0;
  return (
    <div className="flex items-center gap-2" style={{ minWidth: 160 }}>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ background: "var(--muted)" }}>
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: d.full ? "var(--lw-warning)" : "var(--primary)" }} />
      </div>
      <span style={{ fontSize: 12, color: "var(--muted-foreground)", fontVariantNumeric: "tabular-nums" }}>{d.seatsHeld}/{d.seats}</span>
    </div>
  );
}

function DepartureRow({ d, festivals, canManage }: { d: Departure; festivals: { id: string; name: string }[]; canManage: boolean }) {
  const t = useTranslations("catalog");
  const save = useSave();
  const [seats, setSeats] = useState(String(d.seats));
  const [price, setPrice] = useState((d.priceCents / 100).toString());
  const [status, setStatus] = useState(d.status);
  const [reason, setReason] = useState(d.cancelReason ?? "");
  const [note, setNote] = useState(d.notes.en ?? "");
  const [festival, setFestival] = useState(d.festivalId ?? "");
  const cancelled = d.status === "cancelled";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await save.run(`/api/catalog/departures/${d.id}`, {
      version: d.version, seats: Number(seats), priceCents: parseCents(price) ?? 0, status, cancelReason: reason || null,
      festivalId: festival || null, notes: { ...d.notes, en: note },
    }, "PUT");
  }

  return (
    <RowItem block>
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <div className="flex flex-wrap items-center gap-3">
          <span style={{ fontWeight: 700, fontSize: 14 }}>{new Date(`${d.startDate}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })} → {new Date(`${d.endDate}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}</span>
          <StatusBadge status={d.status} label={t(`departure.status.${d.status as (typeof DEPARTURE_STATUSES)[number]}`)} />
          <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{dollars(d.priceCents)}</span>
          <span className="ml-auto"><SeatsBar d={d} /></span>
        </div>
        {save.feedback}
        <fieldset disabled={!canManage || cancelled} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
          <Grid min={160}>
            <FormField label={t("departure.seats")} error={save.error("seats")}><Input type="number" min={Math.max(1, d.seatsHeld)} max={60} placeholder="12" value={seats} onChange={(e) => setSeats(e.target.value)} /></FormField>
            <FormField label={t("departure.price")} error={save.error("priceCents")}><AffixInput prefix="$" inputMode="decimal" placeholder="0.00" value={price} onChange={(e) => setPrice(e.target.value)} /></FormField>
            <FormField label={t("departure.statusLabel")}>
              <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                {DEPARTURE_STATUSES.map((s) => <option key={s} value={s}>{t(`departure.status.${s}`)}</option>)}
              </Select>
            </FormField>
            {festivals.length > 0 ? (
              <FormField label={t("departure.festival")} error={save.error("festivalId")}>
                <Select value={festival} onChange={(e) => setFestival(e.target.value)}>
                  <option value="">{t("none")}</option>
                  {festivals.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </Select>
              </FormField>
            ) : null}
            <FormField label={t("departure.note")}><Input value={note} maxLength={300} placeholder={t("placeholder.note")} onChange={(e) => setNote(e.target.value)} /></FormField>
            {status === "cancelled" ? (
              <FormField label={`${t("departure.reason")} *`} error={save.error("cancelReason")}><Input value={reason} maxLength={300} placeholder={t("placeholder.reason")} onChange={(e) => setReason(e.target.value)} /></FormField>
            ) : null}
          </Grid>
        </fieldset>
        {cancelled ? <Hint>{t("departure.cancelledBecause", { reason: d.cancelReason ?? "" })}</Hint> : null}
        {canManage && !cancelled ? <div className="flex justify-end"><Button type="submit" disabled={save.busy}>{save.busy ? t("saving") : t("departure.save")}</Button></div> : null}
      </form>
    </RowItem>
  );
}

/** A tour's dated runs: add one, change seats, price and status, cancel with a reason. */
export function DeparturesPanel({ tourId, mode, departures, festivals, canManage }: {
  tourId: string; mode: string; departures: Departure[]; festivals: { id: string; name: string }[]; canManage: boolean;
}) {
  const t = useTranslations("catalog");
  const save = useSave();
  const [form, setForm] = useState({ startDate: "", seats: "12", price: "", festival: "", note: "" });
  if (mode === "private") return <Section><Hint>{t("departure.privateOnly")}</Hint></Section>;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const result = await save.run(`/api/catalog/tours/${tourId}/departures`, {
      startDate: form.startDate || null, seats: Number(form.seats), priceCents: parseCents(form.price) ?? 0, status: "open",
      festivalId: form.festival || null, notes: form.note ? { en: form.note } : {},
    });
    if (result) setForm((f) => ({ ...f, startDate: "", note: "" }));
  }

  return (
    <div className="flex flex-col gap-5">
      {canManage ? (
        <Section title={t("departure.add")} description={t("departure.addLead")}>
          <form className="flex flex-col gap-4" onSubmit={add} noValidate>
            {save.feedback}
            <Grid min={170}>
              <FormField label={t("departure.start")} error={save.error("startDate")}><Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></FormField>
              <FormField label={t("departure.seats")} error={save.error("seats")}><Input type="number" min={1} max={60} placeholder="12" value={form.seats} onChange={(e) => setForm({ ...form, seats: e.target.value })} /></FormField>
              <FormField label={t("departure.price")} error={save.error("priceCents")}><AffixInput prefix="$" inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></FormField>
              {festivals.length > 0 ? (
                <FormField label={t("departure.festival")} error={save.error("festivalId")}>
                  <Select value={form.festival} onChange={(e) => setForm({ ...form, festival: e.target.value })}>
                    <option value="">{t("none")}</option>
                    {festivals.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </Select>
                </FormField>
              ) : null}
              <FormField label={t("departure.note")}><Input value={form.note} maxLength={300} placeholder={t("placeholder.note")} onChange={(e) => setForm({ ...form, note: e.target.value })} /></FormField>
            </Grid>
            <div className="flex justify-end"><Button type="submit" icon={<CalendarPlus className="size-4" />} disabled={save.busy}>{t("departure.add")}</Button></div>
          </form>
        </Section>
      ) : null}
      <Section title={t("departure.upcoming")}>
        {departures.length === 0 ? <Hint>{t("departure.none")}</Hint> : (
          <RowList>{departures.map((d) => <DepartureRow key={`${d.id}-${d.version}`} d={d} festivals={festivals} canManage={canManage} />)}</RowList>
        )}
      </Section>
    </div>
  );
}

// ---- Festival dates --------------------------------------------------------------------------------

const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function YearRow({ festivalId, year, canEdit }: { festivalId: string; year: FestivalYear; canEdit: boolean }) {
  const t = useTranslations("catalog");
  const save = useSave();
  const [start, setStart] = useState(year.override?.start ?? year.computed?.start ?? "");
  const [end, setEnd] = useState(year.override?.end ?? year.computed?.end ?? "");
  const [note, setNote] = useState(year.note ?? "");
  return (
    <RowItem block>
      <div className="flex flex-wrap items-center gap-3">
        <span className="lw-display" style={{ fontSize: 20 }}>{year.year}</span>
        <span style={{ fontWeight: 600 }}>{year.effective ? `${day(year.effective.start)} → ${day(year.effective.end)}` : t("dates.none")}</span>
        {year.override ? <StatusBadge status="pending" label={t("dates.corrected")} /> : null}
        {year.computed ? <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{t("dates.computed", { start: day(year.computed.start), end: day(year.computed.end) })}</span> : null}
      </div>
      {save.feedback}
      {canEdit ? (
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void save.run(`/api/catalog/festivals/${festivalId}/dates/${year.year}`, { startDate: start, endDate: end, note }, "PUT"); }}>
          <Grid min={160}>
            <FormField label={t("dates.first")}><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></FormField>
            <FormField label={t("dates.last")}><Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} /></FormField>
            <FormField label={t("dates.note")}><Input value={note} maxLength={200} placeholder={t("placeholder.datesNote")} onChange={(e) => setNote(e.target.value)} /></FormField>
          </Grid>
          <div className="flex flex-wrap justify-end gap-2">
            {year.override ? <Button variant="ghost" disabled={save.busy} onClick={() => save.run(`/api/catalog/festivals/${festivalId}/dates/${year.year}`, undefined, "DELETE")}>{t("dates.useComputed")}</Button> : null}
            <Button type="submit" disabled={save.busy}>{t("dates.correct")}</Button>
          </div>
        </form>
      ) : null}
    </RowItem>
  );
}

export function FestivalDatesPanel({ festivalId, years, canEdit }: { festivalId: string; years: FestivalYear[]; canEdit: boolean }) {
  const t = useTranslations("catalog");
  return (
    <Section title={t("tab.dates")} description={t("dates.lead")}>
      <RowList>{years.map((y) => <YearRow key={`${y.year}-${y.override?.start ?? ""}`} festivalId={festivalId} year={y} canEdit={canEdit} />)}</RowList>
    </Section>
  );
}

// ---- Publishing ------------------------------------------------------------------------------------

/** The checklist, and publish, take off, archive and restore. */
export function PublishPanel({ type, id, status, check, canPublish }: { type: RecordType; id: string; status: string; check: PublishCheck; canPublish: boolean }) {
  const t = useTranslations("catalog");
  const save = useSave();
  const act = (action: "publish" | "unpublish" | "archive" | "restore") => save.run(`/api/catalog/${type}s/${id}/${action}`, {});
  return (
    <section aria-labelledby="publish-heading" className="flex flex-col gap-4 rounded-2xl border p-5" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="publish-heading" style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{t("publish.title")}</h2>
        <StatusBadge status={status} label={t(`status.${status}`)} />
      </div>
      {save.feedback}
      {status !== "archived" ? (
        check.ready ? (
          <p className="flex items-center gap-2" style={{ margin: 0, fontSize: 13, color: "var(--lw-success)", fontWeight: 600 }}><CircleCheck className="size-4" />{t("publish.ready")}</p>
        ) : (
          <div className="flex flex-col gap-2">
            <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: "var(--muted-foreground)" }}>{t("publish.missing")}</p>
            <ul className="flex flex-col gap-2" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {check.problems.map((p) => (
                <li key={p.code} className="flex items-start gap-2" style={{ fontSize: 13, lineHeight: 1.45 }}>
                  <CircleDashed className="mt-0.5 size-4 shrink-0" style={{ color: "var(--lw-warning)" }} />{p.message}
                </li>
              ))}
            </ul>
          </div>
        )
      ) : <Hint>{t("publish.archivedHint")}</Hint>}
      {canPublish ? (
        <div className="flex flex-col gap-2">
          {status === "draft" ? <Button size="md" disabled={save.busy || !check.ready} onClick={() => act("publish")} style={{ justifyContent: "center" }}>{t("publish.publish")}</Button> : null}
          {status === "published" ? <Button size="md" variant="secondary" disabled={save.busy} onClick={() => act("unpublish")} style={{ justifyContent: "center" }}>{t("publish.unpublish")}</Button> : null}
          {status !== "archived" ? <Button variant="danger" disabled={save.busy} onClick={() => act("archive")} style={{ justifyContent: "center" }}>{t("publish.archive")}</Button> : null}
          {status === "archived" ? <Button size="md" variant="secondary" disabled={save.busy} onClick={() => act("restore")} style={{ justifyContent: "center" }}>{t("publish.restore")}</Button> : null}
        </div>
      ) : null}
    </section>
  );
}
