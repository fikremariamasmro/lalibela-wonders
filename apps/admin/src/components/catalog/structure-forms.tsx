"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  ATTRACTION_KINDS, DIFFICULTIES, MEALS, MODES, THEMES, heading,
  type DestinationStructure, type FestivalStructure, type MediaImage, type PlaceOption, type TourStructure, type Translations,
} from "@/lib/catalog";
import { ErrorText, GalleryPicker, ImagePicker, useSave } from "./bits";

type NewRow<T> = Omit<T, "id"> & { id: string | null; key: string };
const key = () => Math.random().toString(36).slice(2);
const move = <T,>(list: T[], i: number, by: number) => { const next = [...list]; [next[i], next[i + by]] = [next[i + by], next[i]]; return next; };
const num = (v: string) => (v.trim() === "" ? null : Number(v));

function Rows({ children }: { children: React.ReactNode }) {
  return <ol className="lw-rows">{children}</ol>;
}

function RowTools({ i, count, onMove, onRemove }: { i: number; count: number; onMove: (by: number) => void; onRemove: () => void }) {
  const t = useTranslations("catalog");
  return (
    <span className="lw-row-actions">
      <button type="button" className="lw-button lw-button-quiet lw-button-small" disabled={i === 0} onClick={() => onMove(-1)} aria-label={t("moveUp")}>↑</button>
      <button type="button" className="lw-button lw-button-quiet lw-button-small" disabled={i === count - 1} onClick={() => onMove(1)} aria-label={t("moveDown")}>↓</button>
      <button type="button" className="lw-button lw-button-danger lw-button-small" onClick={onRemove}>{t("remove")}</button>
    </span>
  );
}

// ---- Tour ------------------------------------------------------------------------------------------

type DayRow = NewRow<{ overnightDestinationId: string | null; meals: string[]; attractionIds: string[]; imageId: string | null; translations: Translations }>;
type FaqRow = { id: string | null; key: string; translations: Translations };

export function TourStructureForm({ id, version, structure, images, places, festivals, canEdit }: {
  id: string; version: string; structure: TourStructure; images: Record<string, MediaImage>;
  places: PlaceOption[]; festivals: { id: string; name: string }[]; canEdit: boolean;
}) {
  const t = useTranslations("catalog");
  const save = useSave();
  const [s, setS] = useState(() => ({ ...structure }));
  const [days, setDays] = useState<DayRow[]>(() => structure.itinerary.map((d) => ({ ...d, key: d.id })));
  const [faqs, setFaqs] = useState<FaqRow[]>(() => structure.faqs.map((f) => ({ id: f.id, key: f.id, translations: f.translations })));
  const set = <K extends keyof TourStructure>(k: K, v: TourStructure[K]) => setS((x) => ({ ...x, [k]: v }));
  const chosen = s.destinationIds.map((d) => places.find((p) => p.id === d)).filter((p): p is PlaceOption => !!p);
  const attractions = chosen.flatMap((p) => p.attractions.map((a) => ({ ...a, place: p.name })));
  const addable = places.filter((p) => !s.destinationIds.includes(p.id));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await save.run(`/api/catalog/tours/${id}`, {
      version, code: s.code, mode: s.mode, days: s.days, nights: s.nights, themes: s.themes, difficulty: s.difficulty,
      minTravellers: s.minTravellers, maxTravellers: s.maxTravellers, startDestinationId: s.startDestinationId, endDestinationId: s.endDestinationId,
      destinationIds: s.destinationIds, festivalIds: s.festivalIds, coverImageId: s.coverImageId, galleryImageIds: s.galleryImageIds,
      featured: s.featured, sortOrder: s.sortOrder,
      itinerary: days.map((d, i) => ({ id: d.id, dayNumber: i + 1, overnightDestinationId: d.overnightDestinationId, meals: d.meals, attractionIds: d.attractionIds, imageId: d.imageId })),
      faqs: faqs.map((f) => ({ id: f.id })),
    }, "PUT");
  }

  return (
    <form className="lw-stack" onSubmit={submit} noValidate>
      {save.feedback}
      <fieldset className="lw-fieldset lw-fieldset-stack" disabled={!canEdit}>
        <legend>{t("structure.basics")}</legend>
        <div className="lw-grid">
          <div className="lw-field">
            <label htmlFor="code">{t("structure.code")}</label>
            <input id="code" value={s.code} maxLength={20} onChange={(e) => set("code", e.target.value.toUpperCase())} aria-invalid={save.error("code") ? true : undefined} />
            <ErrorText text={save.error("code")} />
          </div>
          <div className="lw-field">
            <label htmlFor="mode">{t("structure.mode")}</label>
            <select id="mode" value={s.mode} onChange={(e) => set("mode", e.target.value)}>
              {MODES.map((m) => <option key={m} value={m}>{t(`mode.${m}`)}</option>)}
            </select>
            <p className="lw-hint">{t(`modeHint.${s.mode as (typeof MODES)[number]}`)}</p>
          </div>
          <div className="lw-field">
            <label htmlFor="days">{t("structure.days")}</label>
            <input id="days" type="number" min={1} max={30} value={s.days} onChange={(e) => { const d = Number(e.target.value); setS((x) => ({ ...x, days: d, nights: Math.max(0, d - 1) })); }} />
            <ErrorText text={save.error("days")} />
          </div>
          <div className="lw-field">
            <label htmlFor="nights">{t("structure.nights")}</label>
            <input id="nights" type="number" min={0} max={30} value={s.nights} onChange={(e) => set("nights", Number(e.target.value))} />
            <ErrorText text={save.error("nights")} />
          </div>
          <div className="lw-field">
            <label htmlFor="difficulty">{t("structure.difficulty")}</label>
            <select id="difficulty" value={s.difficulty} onChange={(e) => set("difficulty", e.target.value)}>
              {DIFFICULTIES.map((d) => <option key={d} value={d}>{t(`difficulty.${d}`)}</option>)}
            </select>
          </div>
          <div className="lw-field">
            <label htmlFor="min">{t("structure.minTravellers")}</label>
            <input id="min" type="number" min={1} max={60} value={s.minTravellers} onChange={(e) => set("minTravellers", Number(e.target.value))} />
          </div>
          <div className="lw-field">
            <label htmlFor="max">{t("structure.maxTravellers")}</label>
            <input id="max" type="number" min={1} max={60} value={s.maxTravellers} onChange={(e) => set("maxTravellers", Number(e.target.value))} />
            <ErrorText text={save.error("maxTravellers")} />
          </div>
          <div className="lw-field">
            <label htmlFor="sort">{t("structure.sortOrder")}</label>
            <input id="sort" type="number" value={s.sortOrder} onChange={(e) => set("sortOrder", Number(e.target.value))} />
          </div>
        </div>
        <label className="lw-check"><input type="checkbox" checked={s.featured} onChange={(e) => set("featured", e.target.checked)} />{t("structure.featured")}</label>
        <fieldset className="lw-fieldset">
          <legend>{t("structure.themes")}</legend>
          {THEMES.map((th) => (
            <label key={th} className="lw-check">
              <input type="checkbox" checked={s.themes.includes(th)} onChange={(e) => set("themes", e.target.checked ? [...s.themes, th] : s.themes.filter((x) => x !== th))} />
              {t(`theme.${th}`)}
            </label>
          ))}
          <ErrorText text={save.error("themes")} />
        </fieldset>
      </fieldset>

      <fieldset className="lw-fieldset lw-fieldset-stack" disabled={!canEdit}>
        <legend>{t("structure.places")}</legend>
        <Rows>
          {chosen.map((p, i) => (
            <li key={p.id} className="lw-row">
              <span>{p.name}{p.status !== "published" ? <span className="lw-badge lw-badge-pending">{t(`status.${p.status}`)}</span> : null}</span>
              <RowTools i={i} count={chosen.length} onMove={(by) => set("destinationIds", move(s.destinationIds, i, by))}
                onRemove={() => set("destinationIds", s.destinationIds.filter((x) => x !== p.id))} />
            </li>
          ))}
        </Rows>
        {addable.length > 0 ? (
          <div className="lw-field">
            <label htmlFor="add-place">{t("structure.addPlace")}</label>
            <select id="add-place" value="" onChange={(e) => e.target.value && set("destinationIds", [...s.destinationIds, e.target.value])}>
              <option value="">{t("choose")}</option>
              {addable.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        ) : null}
        <ErrorText text={save.error("destinationIds")} />
        <div className="lw-grid">
          {(["startDestinationId", "endDestinationId"] as const).map((k) => (
            <div key={k} className="lw-field">
              <label htmlFor={k}>{t(`structure.${k}`)}</label>
              <select id={k} value={s[k] ?? ""} onChange={(e) => set(k, e.target.value || null)}>
                <option value="">{t("none")}</option>
                {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <ErrorText text={save.error(k)} />
            </div>
          ))}
        </div>
        {festivals.length > 0 ? (
          <fieldset className="lw-fieldset">
            <legend>{t("structure.festivals")}</legend>
            {festivals.map((f) => (
              <label key={f.id} className="lw-check">
                <input type="checkbox" checked={s.festivalIds.includes(f.id)} onChange={(e) => set("festivalIds", e.target.checked ? [...s.festivalIds, f.id] : s.festivalIds.filter((x) => x !== f.id))} />
                {f.name}
              </label>
            ))}
            <ErrorText text={save.error("festivalIds")} />
          </fieldset>
        ) : null}
      </fieldset>

      <fieldset className="lw-fieldset lw-fieldset-stack" disabled={!canEdit}>
        <legend>{t("structure.images")}</legend>
        <ImagePicker label={t("structure.cover")} value={s.coverImageId} images={images} onChange={(v) => set("coverImageId", v)} disabled={!canEdit} error={save.error("coverImageId")} />
        <GalleryPicker label={t("structure.gallery")} value={s.galleryImageIds} images={images} onChange={(v) => set("galleryImageIds", v)} disabled={!canEdit} error={save.error("galleryImageIds")} />
      </fieldset>

      <fieldset className="lw-fieldset lw-fieldset-stack" disabled={!canEdit}>
        <legend>{t("structure.itinerary", { count: days.length, days: s.days })}</legend>
        {days.length !== s.days ? <p className="lw-alert lw-alert-info">{t("structure.dayCount", { count: days.length, days: s.days })}</p> : null}
        <Rows>
          {days.map((d, i) => {
            const update = (patch: Partial<DayRow>) => setDays((all) => all.map((x) => (x.key === d.key ? { ...x, ...patch } : x)));
            return (
              <li key={d.key} className="lw-row lw-row-block">
                <div className="lw-title-row">
                  <strong>{t("structure.day", { number: i + 1 })}{heading(d.translations.en) ? `: ${heading(d.translations.en)}` : d.id ? "" : ` (${t("new")})`}</strong>
                  <RowTools i={i} count={days.length} onMove={(by) => setDays((all) => move(all, i, by))} onRemove={() => setDays((all) => all.filter((x) => x.key !== d.key))} />
                </div>
                <div className="lw-grid">
                  <div className="lw-field">
                    <label htmlFor={`night-${d.key}`}>{t("structure.overnight")}</label>
                    <select id={`night-${d.key}`} value={d.overnightDestinationId ?? ""} onChange={(e) => update({ overnightDestinationId: e.target.value || null })}>
                      <option value="">{t("structure.noOvernight")}</option>
                      {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>
                  <fieldset className="lw-fieldset">
                    <legend>{t("structure.meals")}</legend>
                    {MEALS.map((m) => (
                      <label key={m} className="lw-check">
                        <input type="checkbox" checked={d.meals.includes(m)} onChange={(e) => update({ meals: e.target.checked ? [...d.meals, m] : d.meals.filter((x) => x !== m) })} />
                        {t(`meal.${m}`)}
                      </label>
                    ))}
                  </fieldset>
                </div>
                {attractions.length > 0 ? (
                  <fieldset className="lw-fieldset">
                    <legend>{t("structure.visits")}</legend>
                    {attractions.map((a) => (
                      <label key={a.id} className="lw-check">
                        <input type="checkbox" checked={d.attractionIds.includes(a.id)}
                          onChange={(e) => update({ attractionIds: e.target.checked ? [...d.attractionIds, a.id] : d.attractionIds.filter((x) => x !== a.id) })} />
                        {a.name} <span className="lw-hint">({a.place})</span>
                      </label>
                    ))}
                  </fieldset>
                ) : null}
                <ImagePicker label={t("structure.dayImage")} value={d.imageId} images={images} onChange={(v) => update({ imageId: v })} disabled={!canEdit} />
                <ErrorText text={save.error(`itinerary.${i}`)} />
              </li>
            );
          })}
        </Rows>
        <ErrorText text={save.error("itinerary")} />
        <button type="button" className="lw-button lw-button-quiet lw-button-small"
          onClick={() => setDays((all) => [...all, { id: null, key: key(), overnightDestinationId: null, meals: ["breakfast"], attractionIds: [], imageId: null, translations: {} }])}>
          {t("structure.addDay")}
        </button>
      </fieldset>

      <fieldset className="lw-fieldset lw-fieldset-stack" disabled={!canEdit}>
        <legend>{t("structure.faqs")}</legend>
        <p className="lw-hint">{t("structure.faqsHint")}</p>
        <Rows>
          {faqs.map((f, i) => (
            <li key={f.key} className="lw-row">
              <span>{f.translations.en?.question ?? (f.id ? t("structure.unwritten") : t("new"))}</span>
              <RowTools i={i} count={faqs.length} onMove={(by) => setFaqs((all) => move(all, i, by))} onRemove={() => setFaqs((all) => all.filter((x) => x.key !== f.key))} />
            </li>
          ))}
        </Rows>
        <ErrorText text={save.error("faqs")} />
        <button type="button" className="lw-button lw-button-quiet lw-button-small" onClick={() => setFaqs((all) => [...all, { id: null, key: key(), translations: {} }])}>{t("structure.addFaq")}</button>
      </fieldset>

      {canEdit ? (
        <div className="lw-sticky-actions">
          <p className="lw-hint">{t("structure.saveHint")}</p>
          <button type="submit" className="lw-button" disabled={save.busy}>{save.busy ? t("saving") : t("structure.save")}</button>
        </div>
      ) : null}
    </form>
  );
}

// ---- Destination -----------------------------------------------------------------------------------

type AttractionRow = NewRow<{ kind: string; latitude: number | null; longitude: number | null; unesco: boolean; imageId: string | null; translations: Translations }>;

export function DestinationStructureForm({ id, version, structure, images, canEdit }: {
  id: string; version: string; structure: DestinationStructure; images: Record<string, MediaImage>; canEdit: boolean;
}) {
  const t = useTranslations("catalog");
  const save = useSave();
  const [s, setS] = useState(() => ({ ...structure, lat: structure.latitude?.toString() ?? "", lng: structure.longitude?.toString() ?? "" }));
  const [rows, setRows] = useState<AttractionRow[]>(() => structure.attractions.map((a) => ({ ...a, key: a.id })));
  const months = Array.from({ length: 12 }, (_, i) => i + 1);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await save.run(`/api/catalog/destinations/${id}`, {
      version, region: s.region, latitude: num(s.lat), longitude: num(s.lng), bestMonths: s.bestMonths, coverImageId: s.coverImageId,
      galleryImageIds: s.galleryImageIds, featured: s.featured, sortOrder: s.sortOrder,
      attractions: rows.map((r) => ({ id: r.id, kind: r.kind, latitude: r.latitude, longitude: r.longitude, unesco: r.unesco, imageId: r.imageId })),
    }, "PUT");
  }

  return (
    <form className="lw-stack" onSubmit={submit} noValidate>
      {save.feedback}
      <fieldset className="lw-fieldset lw-fieldset-stack" disabled={!canEdit}>
        <legend>{t("structure.basics")}</legend>
        <div className="lw-grid">
          <div className="lw-field">
            <label htmlFor="region">{t("structure.region")}</label>
            <input id="region" value={s.region ?? ""} maxLength={60} onChange={(e) => setS((x) => ({ ...x, region: e.target.value }))} />
          </div>
          <div className="lw-field">
            <label htmlFor="lat">{t("structure.latitude")}</label>
            <input id="lat" inputMode="decimal" value={s.lat} onChange={(e) => setS((x) => ({ ...x, lat: e.target.value }))} aria-invalid={save.error("latitude") ? true : undefined} />
          </div>
          <div className="lw-field">
            <label htmlFor="lng">{t("structure.longitude")}</label>
            <input id="lng" inputMode="decimal" value={s.lng} onChange={(e) => setS((x) => ({ ...x, lng: e.target.value }))} />
          </div>
          <div className="lw-field">
            <label htmlFor="sort">{t("structure.sortOrder")}</label>
            <input id="sort" type="number" value={s.sortOrder} onChange={(e) => setS((x) => ({ ...x, sortOrder: Number(e.target.value) }))} />
          </div>
        </div>
        <ErrorText text={save.error("latitude")} />
        <label className="lw-check"><input type="checkbox" checked={s.featured} onChange={(e) => setS((x) => ({ ...x, featured: e.target.checked }))} />{t("structure.featured")}</label>
        <fieldset className="lw-fieldset">
          <legend>{t("structure.bestMonths")}</legend>
          {months.map((m) => (
            <label key={m} className="lw-check">
              <input type="checkbox" checked={s.bestMonths.includes(m)} onChange={(e) => setS((x) => ({ ...x, bestMonths: e.target.checked ? [...x.bestMonths, m] : x.bestMonths.filter((y) => y !== m) }))} />
              {new Date(2000, m - 1, 1).toLocaleString("en", { month: "short" })}
            </label>
          ))}
        </fieldset>
      </fieldset>

      <fieldset className="lw-fieldset lw-fieldset-stack" disabled={!canEdit}>
        <legend>{t("structure.images")}</legend>
        <ImagePicker label={t("structure.cover")} value={s.coverImageId} images={images} onChange={(v) => setS((x) => ({ ...x, coverImageId: v }))} disabled={!canEdit} error={save.error("coverImageId")} />
        <GalleryPicker label={t("structure.gallery")} value={s.galleryImageIds} images={images} onChange={(v) => setS((x) => ({ ...x, galleryImageIds: v }))} disabled={!canEdit} error={save.error("galleryImageIds")} />
      </fieldset>

      <fieldset className="lw-fieldset lw-fieldset-stack" disabled={!canEdit}>
        <legend>{t("structure.attractions")}</legend>
        <p className="lw-hint">{t("structure.attractionsHint")}</p>
        <Rows>
          {rows.map((r, i) => {
            const update = (patch: Partial<AttractionRow>) => setRows((all) => all.map((x) => (x.key === r.key ? { ...x, ...patch } : x)));
            return (
              <li key={r.key} className="lw-row lw-row-block">
                <div className="lw-title-row">
                  <strong>{heading(r.translations.en) || (r.id ? t("structure.unwritten") : t("new"))}</strong>
                  <RowTools i={i} count={rows.length} onMove={(by) => setRows((all) => move(all, i, by))} onRemove={() => setRows((all) => all.filter((x) => x.key !== r.key))} />
                </div>
                <div className="lw-grid">
                  <div className="lw-field">
                    <label htmlFor={`kind-${r.key}`}>{t("structure.kind")}</label>
                    <select id={`kind-${r.key}`} value={r.kind} onChange={(e) => update({ kind: e.target.value })}>
                      {ATTRACTION_KINDS.map((k) => <option key={k} value={k}>{t(`kind.${k}`)}</option>)}
                    </select>
                  </div>
                  <div className="lw-field">
                    <label htmlFor={`alat-${r.key}`}>{t("structure.latitude")}</label>
                    <input id={`alat-${r.key}`} inputMode="decimal" defaultValue={r.latitude ?? ""} onBlur={(e) => update({ latitude: num(e.target.value) })} />
                  </div>
                  <div className="lw-field">
                    <label htmlFor={`alng-${r.key}`}>{t("structure.longitude")}</label>
                    <input id={`alng-${r.key}`} inputMode="decimal" defaultValue={r.longitude ?? ""} onBlur={(e) => update({ longitude: num(e.target.value) })} />
                  </div>
                </div>
                <label className="lw-check"><input type="checkbox" checked={r.unesco} onChange={(e) => update({ unesco: e.target.checked })} />{t("structure.unesco")}</label>
                <ImagePicker label={t("structure.attractionImage")} value={r.imageId} images={images} onChange={(v) => update({ imageId: v })} disabled={!canEdit} />
                <ErrorText text={save.error(`attractions.${i}`)} />
              </li>
            );
          })}
        </Rows>
        <ErrorText text={save.error("attractions")} />
        <button type="button" className="lw-button lw-button-quiet lw-button-small"
          onClick={() => setRows((all) => [...all, { id: null, key: key(), kind: "church", latitude: null, longitude: null, unesco: false, imageId: null, translations: {} }])}>
          {t("structure.addAttraction")}
        </button>
      </fieldset>

      {canEdit ? (
        <div className="lw-sticky-actions">
          <p className="lw-hint">{t("structure.saveHint")}</p>
          <button type="submit" className="lw-button" disabled={save.busy}>{save.busy ? t("saving") : t("structure.save")}</button>
        </div>
      ) : null}
    </form>
  );
}

// ---- Festival --------------------------------------------------------------------------------------

export const ETHIOPIAN_MONTHS = ["Meskerem", "Tikimt", "Hidar", "Tahsas", "Tir", "Yekatit", "Megabit", "Miyazya", "Ginbot", "Sene", "Hamle", "Nehase", "Pagume"];

export function FestivalStructureForm({ id, version, structure, images, places, canEdit }: {
  id: string; version: string; structure: FestivalStructure; images: Record<string, MediaImage>; places: PlaceOption[]; canEdit: boolean;
}) {
  const t = useTranslations("catalog");
  const save = useSave();
  const [s, setS] = useState(() => ({ ...structure, ethiopianMonth: structure.ethiopianMonth ?? 1, ethiopianDay: structure.ethiopianDay ?? 1, easterOffsetDays: structure.easterOffsetDays ?? 0 }));
  const set = <K extends keyof typeof s>(k: K, v: (typeof s)[K]) => setS((x) => ({ ...x, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await save.run(`/api/catalog/festivals/${id}`, {
      version, code: s.code, rule: s.rule, ethiopianMonth: s.ethiopianMonth, ethiopianDay: s.ethiopianDay, easterOffsetDays: s.easterOffsetDays,
      startOffsetDays: s.startOffsetDays, lengthDays: s.lengthDays, destinationIds: s.destinationIds, coverImageId: s.coverImageId,
      galleryImageIds: s.galleryImageIds, sortOrder: s.sortOrder,
    }, "PUT");
  }

  return (
    <form className="lw-stack" onSubmit={submit} noValidate>
      {save.feedback}
      <fieldset className="lw-fieldset lw-fieldset-stack" disabled={!canEdit}>
        <legend>{t("festival.rule")}</legend>
        <div className="lw-grid">
          <div className="lw-field">
            <label htmlFor="code">{t("structure.code")}</label>
            <input id="code" value={s.code} maxLength={40} onChange={(e) => set("code", e.target.value.toLowerCase())} />
            <ErrorText text={save.error("code")} />
          </div>
          <div className="lw-field">
            <label htmlFor="rule">{t("festival.ruleKind")}</label>
            <select id="rule" value={s.rule} onChange={(e) => set("rule", e.target.value as "ethiopian" | "easter")}>
              <option value="ethiopian">{t("festival.ethiopian")}</option>
              <option value="easter">{t("festival.easter")}</option>
            </select>
          </div>
          {s.rule === "ethiopian" ? (
            <>
              <div className="lw-field">
                <label htmlFor="month">{t("festival.month")}</label>
                <select id="month" value={s.ethiopianMonth} onChange={(e) => set("ethiopianMonth", Number(e.target.value))}>
                  {ETHIOPIAN_MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                </select>
              </div>
              <div className="lw-field">
                <label htmlFor="day">{t("festival.day")}</label>
                <input id="day" type="number" min={1} max={s.ethiopianMonth === 13 ? 6 : 30} value={s.ethiopianDay} onChange={(e) => set("ethiopianDay", Number(e.target.value))} />
              </div>
            </>
          ) : (
            <div className="lw-field">
              <label htmlFor="easter">{t("festival.easterOffset")}</label>
              <input id="easter" type="number" min={-100} max={100} value={s.easterOffsetDays} onChange={(e) => set("easterOffsetDays", Number(e.target.value))} />
              <p className="lw-hint">{t("festival.easterOffsetHint")}</p>
            </div>
          )}
          <div className="lw-field">
            <label htmlFor="offset">{t("festival.startOffset")}</label>
            <input id="offset" type="number" min={-14} max={14} value={s.startOffsetDays} onChange={(e) => set("startOffsetDays", Number(e.target.value))} />
            <p className="lw-hint">{t("festival.startOffsetHint")}</p>
          </div>
          <div className="lw-field">
            <label htmlFor="length">{t("festival.length")}</label>
            <input id="length" type="number" min={1} max={14} value={s.lengthDays} onChange={(e) => set("lengthDays", Number(e.target.value))} />
          </div>
          <div className="lw-field">
            <label htmlFor="sort">{t("structure.sortOrder")}</label>
            <input id="sort" type="number" value={s.sortOrder} onChange={(e) => set("sortOrder", Number(e.target.value))} />
          </div>
        </div>
        <ErrorText text={save.error("rule")} />
        <fieldset className="lw-fieldset">
          <legend>{t("festival.places")}</legend>
          {places.map((p) => (
            <label key={p.id} className="lw-check">
              <input type="checkbox" checked={s.destinationIds.includes(p.id)} onChange={(e) => set("destinationIds", e.target.checked ? [...s.destinationIds, p.id] : s.destinationIds.filter((x) => x !== p.id))} />
              {p.name}
            </label>
          ))}
          <ErrorText text={save.error("destinationIds")} />
        </fieldset>
      </fieldset>
      <fieldset className="lw-fieldset lw-fieldset-stack" disabled={!canEdit}>
        <legend>{t("structure.images")}</legend>
        <ImagePicker label={t("structure.cover")} value={s.coverImageId} images={images} onChange={(v) => set("coverImageId", v)} disabled={!canEdit} error={save.error("coverImageId")} />
        <GalleryPicker label={t("structure.gallery")} value={s.galleryImageIds} images={images} onChange={(v) => set("galleryImageIds", v)} disabled={!canEdit} error={save.error("galleryImageIds")} />
      </fieldset>
      {canEdit ? <button type="submit" className="lw-button" disabled={save.busy}>{save.busy ? t("saving") : t("structure.save")}</button> : null}
    </form>
  );
}
