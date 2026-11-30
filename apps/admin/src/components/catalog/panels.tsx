"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { DEPARTURE_STATUSES, parseCents, type Departure, type FestivalYear, type Prices, type PublishCheck, type RecordType } from "@/lib/catalog";
import { ErrorText, useSave } from "./bits";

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
    <form className="lw-stack" onSubmit={submit} noValidate>
      {save.feedback}
      <p className="lw-hint">{t("prices.lead")}</p>
      <fieldset className="lw-fieldset lw-fieldset-stack" disabled={!canEdit}>
        <legend>{t("prices.tiers")}</legend>
        <label className="lw-check"><input type="checkbox" checked={onRequest} onChange={(e) => setOnRequest(e.target.checked)} />{t("prices.onRequest")}</label>
        {!onRequest ? (
          <div className="lw-table-wrap">
            <table className="lw-table">
              <thead><tr><th scope="col">{t("prices.group")}</th><th scope="col">{t("prices.upTo")}</th><th scope="col">{t("prices.perPerson")}</th><th scope="col"><span className="lw-visually-hidden">{t("remove")}</span></th></tr></thead>
              <tbody>
                {shown.map((r, i) => (
                  <tr key={i}>
                    <td>{i === shown.length - 1 ? t("prices.andMore", { min: r.min }) : r.min}</td>
                    <td>
                      {i === shown.length - 1 ? "—" : (
                        <input aria-label={t("prices.upToFor", { min: r.min })} type="number" min={r.min} max={60} value={r.max}
                          onChange={(e) => setRows((all) => all.map((x, j) => (j === i ? { ...x, max: e.target.value } : x)))} />
                      )}
                    </td>
                    <td>
                      <input aria-label={t("prices.priceFor", { min: r.min })} inputMode="decimal" value={r.price} placeholder="0"
                        onChange={(e) => setRows((all) => all.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} />
                    </td>
                    <td>{shown.length > 1 ? <button type="button" className="lw-button lw-button-quiet lw-button-small" onClick={() => setRows((all) => all.filter((_, j) => j !== i))}>{t("remove")}</button> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {!onRequest && rows.length < 10 ? (
          <button type="button" className="lw-button lw-button-quiet lw-button-small"
            onClick={() => setRows((all) => [...all.slice(0, -1), { ...all[all.length - 1], max: String(Number(shown[shown.length - 1].min)) }, { min: 0, max: "", price: "" }])}>
            {t("prices.addTier")}
          </button>
        ) : null}
        <p className="lw-hint">{t("prices.rules")}</p>
        <ErrorText text={local ?? save.error("tiers")} />
      </fieldset>
      <fieldset className="lw-fieldset lw-fieldset-stack" disabled={!canEdit}>
        <legend>{t("prices.extras")}</legend>
        <div className="lw-grid">
          <div className="lw-field">
            <label htmlFor="supplement">{t("prices.supplement")}</label>
            <input id="supplement" inputMode="decimal" value={supplement} onChange={(e) => setSupplement(e.target.value)} />
            <ErrorText text={save.error("singleSupplementCents")} />
          </div>
          <div className="lw-field">
            <label htmlFor="deposit">{t("prices.deposit")}</label>
            <input id="deposit" type="number" min={10} max={100} value={deposit} onChange={(e) => setDeposit(e.target.value)} placeholder="30" />
            <p className="lw-hint">{t("prices.depositHint")}</p>
            <ErrorText text={save.error("depositPercent")} />
          </div>
        </div>
      </fieldset>
      {canEdit ? <button type="submit" className="lw-button" disabled={save.busy}>{save.busy ? t("saving") : t("prices.save")}</button> : null}
    </form>
  );
}

// ---- Departures ------------------------------------------------------------------------------------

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
    <li className="lw-row lw-row-block">
      <form className="lw-stack" onSubmit={submit} noValidate>
        <div className="lw-title-row">
          <strong>{d.startDate} → {d.endDate}</strong>
          <span className={`lw-badge lw-badge-${cancelled ? "deactivated" : d.full ? "warning" : "active"}`}>{t(`departure.status.${d.status as (typeof DEPARTURE_STATUSES)[number]}`)}</span>
          <span className="lw-hint">{t("departure.seatsLine", { held: d.seatsHeld, seats: d.seats, free: d.freeSeats })}</span>
        </div>
        {save.feedback}
        <fieldset className="lw-fieldset lw-grid" disabled={!canManage || cancelled}>
          <div className="lw-field">
            <label htmlFor={`seats-${d.id}`}>{t("departure.seats")}</label>
            <input id={`seats-${d.id}`} type="number" min={Math.max(1, d.seatsHeld)} max={60} value={seats} onChange={(e) => setSeats(e.target.value)} />
            <ErrorText text={save.error("seats")} />
          </div>
          <div className="lw-field">
            <label htmlFor={`price-${d.id}`}>{t("departure.price")}</label>
            <input id={`price-${d.id}`} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
            <ErrorText text={save.error("priceCents")} />
          </div>
          <div className="lw-field">
            <label htmlFor={`status-${d.id}`}>{t("departure.statusLabel")}</label>
            <select id={`status-${d.id}`} value={status} onChange={(e) => setStatus(e.target.value)}>
              {DEPARTURE_STATUSES.map((s) => <option key={s} value={s}>{t(`departure.status.${s}`)}</option>)}
            </select>
          </div>
          {festivals.length > 0 ? (
            <div className="lw-field">
              <label htmlFor={`festival-${d.id}`}>{t("departure.festival")}</label>
              <select id={`festival-${d.id}`} value={festival} onChange={(e) => setFestival(e.target.value)}>
                <option value="">{t("none")}</option>
                {festivals.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
              <ErrorText text={save.error("festivalId")} />
            </div>
          ) : null}
          <div className="lw-field">
            <label htmlFor={`note-${d.id}`}>{t("departure.note")}</label>
            <input id={`note-${d.id}`} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
          </div>
          {status === "cancelled" ? (
            <div className="lw-field">
              <label htmlFor={`reason-${d.id}`}>{t("departure.reason")} *</label>
              <input id={`reason-${d.id}`} value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
              <ErrorText text={save.error("cancelReason")} />
            </div>
          ) : null}
        </fieldset>
        {cancelled ? <p className="lw-hint">{t("departure.cancelledBecause", { reason: d.cancelReason ?? "" })}</p> : null}
        {canManage && !cancelled ? <button type="submit" className="lw-button lw-button-small" disabled={save.busy}>{t("departure.save")}</button> : null}
      </form>
    </li>
  );
}

/** A tour's dated runs: add one, change seats, price and status, cancel with a reason. */
export function DeparturesPanel({ tourId, mode, departures, festivals, canManage }: {
  tourId: string; mode: string; departures: Departure[]; festivals: { id: string; name: string }[]; canManage: boolean;
}) {
  const t = useTranslations("catalog");
  const save = useSave();
  const [form, setForm] = useState({ startDate: "", seats: "12", price: "", festival: "", note: "" });
  if (mode === "private") return <p className="lw-alert lw-alert-info">{t("departure.privateOnly")}</p>;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const result = await save.run(`/api/catalog/tours/${tourId}/departures`, {
      startDate: form.startDate || null, seats: Number(form.seats), priceCents: parseCents(form.price) ?? 0, status: "open",
      festivalId: form.festival || null, notes: form.note ? { en: form.note } : {},
    });
    if (result) setForm((f) => ({ ...f, startDate: "", note: "" }));
  }

  return (
    <div className="lw-stack">
      {departures.length === 0 ? <p className="lw-hint">{t("departure.none")}</p> : null}
      <ol className="lw-rows">{departures.map((d) => <DepartureRow key={`${d.id}-${d.version}`} d={d} festivals={festivals} canManage={canManage} />)}</ol>
      {canManage ? (
        <form className="lw-card lw-stack" onSubmit={add} noValidate>
          <h3>{t("departure.add")}</h3>
          {save.feedback}
          <div className="lw-grid">
            <div className="lw-field">
              <label htmlFor="dep-start">{t("departure.start")}</label>
              <input id="dep-start" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
              <ErrorText text={save.error("startDate")} />
            </div>
            <div className="lw-field">
              <label htmlFor="dep-seats">{t("departure.seats")}</label>
              <input id="dep-seats" type="number" min={1} max={60} value={form.seats} onChange={(e) => setForm({ ...form, seats: e.target.value })} />
              <ErrorText text={save.error("seats")} />
            </div>
            <div className="lw-field">
              <label htmlFor="dep-price">{t("departure.price")}</label>
              <input id="dep-price" inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
              <ErrorText text={save.error("priceCents")} />
            </div>
            {festivals.length > 0 ? (
              <div className="lw-field">
                <label htmlFor="dep-festival">{t("departure.festival")}</label>
                <select id="dep-festival" value={form.festival} onChange={(e) => setForm({ ...form, festival: e.target.value })}>
                  <option value="">{t("none")}</option>
                  {festivals.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
                <ErrorText text={save.error("festivalId")} />
              </div>
            ) : null}
            <div className="lw-field">
              <label htmlFor="dep-note">{t("departure.note")}</label>
              <input id="dep-note" value={form.note} maxLength={300} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </div>
          </div>
          <button type="submit" className="lw-button lw-button-small" disabled={save.busy}>{t("departure.add")}</button>
        </form>
      ) : null}
    </div>
  );
}

// ---- Festival dates --------------------------------------------------------------------------------

function YearRow({ festivalId, year, canEdit }: { festivalId: string; year: FestivalYear; canEdit: boolean }) {
  const t = useTranslations("catalog");
  const save = useSave();
  const [start, setStart] = useState(year.override?.start ?? year.computed?.start ?? "");
  const [end, setEnd] = useState(year.override?.end ?? year.computed?.end ?? "");
  const [note, setNote] = useState(year.note ?? "");
  return (
    <li className="lw-row lw-row-block">
      <div className="lw-title-row">
        <strong>{year.year}</strong>
        <span>{year.effective ? `${year.effective.start} → ${year.effective.end}` : t("dates.none")}</span>
        {year.override ? <span className="lw-badge lw-badge-change">{t("dates.corrected")}</span> : null}
        {year.computed ? <span className="lw-hint">{t("dates.computed", { start: year.computed.start, end: year.computed.end })}</span> : null}
      </div>
      {save.feedback}
      {canEdit ? (
        <form className="lw-row-actions" onSubmit={(e) => { e.preventDefault(); void save.run(`/api/catalog/festivals/${festivalId}/dates/${year.year}`, { startDate: start, endDate: end, note }, "PUT"); }}>
          <label className="lw-visually-hidden" htmlFor={`s-${year.year}`}>{t("dates.first")}</label>
          <input id={`s-${year.year}`} type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          <label className="lw-visually-hidden" htmlFor={`e-${year.year}`}>{t("dates.last")}</label>
          <input id={`e-${year.year}`} type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
          <label className="lw-visually-hidden" htmlFor={`n-${year.year}`}>{t("dates.note")}</label>
          <input id={`n-${year.year}`} value={note} maxLength={200} placeholder={t("dates.note")} onChange={(e) => setNote(e.target.value)} />
          <button type="submit" className="lw-button lw-button-small" disabled={save.busy}>{t("dates.correct")}</button>
          {year.override ? (
            <button type="button" className="lw-button lw-button-quiet lw-button-small" disabled={save.busy}
              onClick={() => save.run(`/api/catalog/festivals/${festivalId}/dates/${year.year}`, undefined, "DELETE")}>{t("dates.useComputed")}</button>
          ) : null}
        </form>
      ) : null}
    </li>
  );
}

export function FestivalDatesPanel({ festivalId, years, canEdit }: { festivalId: string; years: FestivalYear[]; canEdit: boolean }) {
  const t = useTranslations("catalog");
  return (
    <div className="lw-stack">
      <p className="lw-hint">{t("dates.lead")}</p>
      <ol className="lw-rows">{years.map((y) => <YearRow key={`${y.year}-${y.override?.start ?? ""}`} festivalId={festivalId} year={y} canEdit={canEdit} />)}</ol>
    </div>
  );
}

// ---- Publishing ------------------------------------------------------------------------------------

/** The checklist, and publish, take off, archive and restore. */
export function PublishPanel({ type, id, status, check, canPublish }: { type: RecordType; id: string; status: string; check: PublishCheck; canPublish: boolean }) {
  const t = useTranslations("catalog");
  const save = useSave();
  const act = (action: "publish" | "unpublish" | "archive" | "restore") => save.run(`/api/catalog/${type}s/${id}/${action}`, {});
  return (
    <section className="lw-card lw-stack" aria-labelledby="publish-heading">
      <h2 id="publish-heading">{t("publish.title")}</h2>
      <p><span className={`lw-badge lw-badge-${status === "published" ? "active" : status === "archived" ? "deactivated" : "pending"}`}>{t(`status.${status}`)}</span></p>
      {save.feedback}
      {status !== "archived" ? (
        check.ready ? <p className="lw-alert lw-alert-success">{t("publish.ready")}</p> : (
          <div>
            <p>{t("publish.missing")}</p>
            <ul className="lw-list">{check.problems.map((p) => <li key={p.code}>{p.message}</li>)}</ul>
          </div>
        )
      ) : <p className="lw-hint">{t("publish.archivedHint")}</p>}
      {canPublish ? (
        <div className="lw-row-actions">
          {status === "draft" ? <button type="button" className="lw-button" disabled={save.busy || !check.ready} onClick={() => act("publish")}>{t("publish.publish")}</button> : null}
          {status === "published" ? <button type="button" className="lw-button lw-button-quiet" disabled={save.busy} onClick={() => act("unpublish")}>{t("publish.unpublish")}</button> : null}
          {status !== "archived" ? <button type="button" className="lw-button lw-button-danger lw-button-small" disabled={save.busy} onClick={() => act("archive")}>{t("publish.archive")}</button> : null}
          {status === "archived" ? <button type="button" className="lw-button lw-button-quiet" disabled={save.busy} onClick={() => act("restore")}>{t("publish.restore")}</button> : null}
        </div>
      ) : null}
    </section>
  );
}

