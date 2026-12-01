"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Badge, Button, FormField, Input, Select } from "@lalibela/ui";
import {
  ATTRACTION_KINDS, DIFFICULTIES, MEALS, MODES, THEMES, heading,
  type DestinationStructure, type FestivalStructure, type MediaImage, type PlaceOption, type TourStructure, type Translations,
} from "@/lib/catalog";
import { Check, ChipGroup, ErrorText, Grid, Hint, IconButton, NumberField, RowItem, RowList, Section, SelectField } from "../kit";
import { GalleryPicker, ImagePicker, useSave } from "./bits";

type NewRow<T> = Omit<T, "id"> & { id: string | null; key: string };
const key = () => Math.random().toString(36).slice(2);
const move = <T,>(list: T[], i: number, by: number) => { const next = [...list]; [next[i], next[i + by]] = [next[i + by], next[i]]; return next; };
const num = (v: string) => (v.trim() === "" ? null : Number(v));

function RowTools({ i, count, onMove, onRemove }: { i: number; count: number; onMove: (by: number) => void; onRemove: () => void }) {
  const t = useTranslations("catalog");
  return (
    <span className="flex items-center gap-1">
      <IconButton label={t("moveUp")} disabled={i === 0} onClick={() => onMove(-1)}><ArrowUp className="size-3.5" /></IconButton>
      <IconButton label={t("moveDown")} disabled={i === count - 1} onClick={() => onMove(1)}><ArrowDown className="size-3.5" /></IconButton>
      <IconButton label={t("remove")} danger onClick={onRemove}><Trash2 className="size-3.5" /></IconButton>
    </span>
  );
}

/** The bar at the foot of a long form: what saving does, and the save button. Sticks to the bottom while scrolling. */
function SaveBar({ hint, busy, label }: { hint?: string; busy: boolean; label: string }) {
  const t = useTranslations("catalog");
  return (
    <div className="sticky bottom-0 z-[4] -mx-1 flex flex-wrap items-center justify-end gap-3 rounded-xl border px-4 py-3 shadow-sm"
      style={{ background: "color-mix(in srgb, var(--card) 94%, transparent)", backdropFilter: "blur(6px)", borderColor: "var(--border)" }}>
      {hint ? <span className="mr-auto" style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{hint}</span> : null}
      <Button type="submit" size="md" disabled={busy}>{busy ? t("saving") : label}</Button>
    </div>
  );
}

function Labelled({ label, children, error, hint }: { label: string; children: ReactNode; error?: string; hint?: string }) {
  return <FormField label={label} error={error} hint={hint}>{children}</FormField>;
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
  const placeOptions = [{ value: "", label: t("none") }, ...places.map((p) => ({ value: p.id, label: p.name }))];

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
    <form className="flex flex-col gap-5" onSubmit={submit} noValidate>
      {save.feedback}
      <fieldset disabled={!canEdit} className="flex flex-col gap-5" style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
        <Section title={t("structure.basics")} description={t(`modeHint.${s.mode as (typeof MODES)[number]}`)}>
          <Grid min={170}>
            <Labelled label={t("structure.code")} error={save.error("code")}>
              <Input value={s.code} maxLength={20} placeholder="LAL-07" onChange={(e) => set("code", e.target.value.toUpperCase())} invalid={Boolean(save.error("code"))} className="mono" />
            </Labelled>
            <SelectField label={t("structure.mode")} value={s.mode} onChange={(v) => set("mode", v)} options={MODES.map((m) => ({ value: m, label: t(`mode.${m}`) }))} />
            <NumberField label={t("structure.days")} min={1} max={30} value={s.days} error={save.error("days")}
              onChange={(v) => { const d = Number(v); setS((x) => ({ ...x, days: d, nights: Math.max(0, d - 1) })); }} />
            <NumberField label={t("structure.nights")} min={0} max={30} value={s.nights} error={save.error("nights")} onChange={(v) => set("nights", Number(v))} />
            <SelectField label={t("structure.difficulty")} value={s.difficulty} onChange={(v) => set("difficulty", v)} options={DIFFICULTIES.map((d) => ({ value: d, label: t(`difficulty.${d}`) }))} />
            <NumberField label={t("structure.minTravellers")} min={1} max={60} value={s.minTravellers} onChange={(v) => set("minTravellers", Number(v))} />
            <NumberField label={t("structure.maxTravellers")} min={1} max={60} value={s.maxTravellers} error={save.error("maxTravellers")} onChange={(v) => set("maxTravellers", Number(v))} />
            <NumberField label={t("structure.sortOrder")} placeholder="0" value={s.sortOrder} onChange={(v) => set("sortOrder", Number(v))} />
          </Grid>
          <Check label={t("structure.featured")} hint={t("structure.featuredHint")} checked={s.featured} onChange={(v) => set("featured", v)} />
          <ChipGroup label={t("structure.themes")} value={s.themes} onChange={(v) => set("themes", v)} options={THEMES.map((th) => ({ value: th, label: t(`theme.${th}`) }))} />
          <ErrorText text={save.error("themes")} />
        </Section>

        <Section title={t("structure.places")} description={t("structure.placesHint")}>
          {chosen.length > 0 ? (
            <RowList>
              {chosen.map((p, i) => (
                <RowItem key={p.id}>
                  <span className="flex items-center gap-3">
                    <span className="flex size-7 items-center justify-center rounded-full" style={{ background: "var(--secondary)", color: "var(--primary)", fontSize: 12, fontWeight: 700 }}>{i + 1}</span>
                    <span style={{ fontWeight: 600 }}>{p.name}</span>
                    {p.status !== "published" ? <Badge label={t(`status.${p.status}`)} variant="warning" /> : null}
                  </span>
                  <RowTools i={i} count={chosen.length} onMove={(by) => set("destinationIds", move(s.destinationIds, i, by))}
                    onRemove={() => set("destinationIds", s.destinationIds.filter((x) => x !== p.id))} />
                </RowItem>
              ))}
            </RowList>
          ) : <Hint>{t("structure.noPlaces")}</Hint>}
          {addable.length > 0 ? (
            <div style={{ maxWidth: 320 }}>
              <Labelled label={t("structure.addPlace")}>
                <Select value="" onChange={(e) => e.target.value && set("destinationIds", [...s.destinationIds, e.target.value])}>
                  <option value="">{t("choose")}</option>
                  {addable.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
              </Labelled>
            </div>
          ) : null}
          <ErrorText text={save.error("destinationIds")} />
          <Grid min={220}>
            <SelectField label={t("structure.startDestinationId")} value={s.startDestinationId ?? ""} onChange={(v) => set("startDestinationId", v || null)} options={placeOptions} error={save.error("startDestinationId")} />
            <SelectField label={t("structure.endDestinationId")} value={s.endDestinationId ?? ""} onChange={(v) => set("endDestinationId", v || null)} options={placeOptions} error={save.error("endDestinationId")} />
          </Grid>
          {festivals.length > 0 ? (
            <ChipGroup label={t("structure.festivals")} value={s.festivalIds} onChange={(v) => set("festivalIds", v)} options={festivals.map((f) => ({ value: f.id, label: f.name }))} />
          ) : null}
          <ErrorText text={save.error("festivalIds")} />
        </Section>

        <Section title={t("structure.images")} description={t("structure.imagesHint")}>
          <ImagePicker label={t("structure.cover")} value={s.coverImageId} images={images} onChange={(v) => set("coverImageId", v)} disabled={!canEdit} error={save.error("coverImageId")} />
          <GalleryPicker label={t("structure.gallery")} value={s.galleryImageIds} images={images} onChange={(v) => set("galleryImageIds", v)} disabled={!canEdit} error={save.error("galleryImageIds")} />
        </Section>

        <Section title={t("structure.itinerary", { count: days.length, days: s.days })}
          description={days.length !== s.days ? t("structure.dayCount", { count: days.length, days: s.days }) : t("structure.itineraryHint")}
          actions={canEdit ? (
            <Button variant="secondary" icon={<Plus className="size-4" />}
              onClick={() => setDays((all) => [...all, { id: null, key: key(), overnightDestinationId: null, meals: ["breakfast"], attractionIds: [], imageId: null, translations: {} }])}>
              {t("structure.addDay")}
            </Button>
          ) : undefined}>
          <RowList>
            {days.map((d, i) => {
              const update = (patch: Partial<DayRow>) => setDays((all) => all.map((x) => (x.key === d.key ? { ...x, ...patch } : x)));
              return (
                <RowItem key={d.key} block>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <span className="rounded-md px-2 py-0.5" style={{ background: "var(--primary)", color: "#fff", fontSize: 11, fontWeight: 700 }}>{t("structure.day", { number: i + 1 })}</span>
                      <span style={{ fontWeight: 600 }}>{heading(d.translations.en) || (d.id ? t("structure.unwritten") : t("new"))}</span>
                    </span>
                    {canEdit ? <RowTools i={i} count={days.length} onMove={(by) => setDays((all) => move(all, i, by))} onRemove={() => setDays((all) => all.filter((x) => x.key !== d.key))} /> : null}
                  </div>
                  <Grid min={220}>
                    <SelectField label={t("structure.overnight")} value={d.overnightDestinationId ?? ""} onChange={(v) => update({ overnightDestinationId: v || null })}
                      options={[{ value: "", label: t("structure.noOvernight") }, ...places.map((p) => ({ value: p.id, label: p.name }))]} />
                    <ChipGroup label={t("structure.meals")} value={d.meals} onChange={(v) => update({ meals: v })} options={MEALS.map((m) => ({ value: m, label: t(`meal.${m}`) }))} />
                  </Grid>
                  {attractions.length > 0 ? (
                    <ChipGroup label={t("structure.visits")} value={d.attractionIds} onChange={(v) => update({ attractionIds: v })}
                      options={attractions.map((a) => ({ value: a.id, label: `${a.name} · ${a.place}` }))} />
                  ) : null}
                  <ImagePicker label={t("structure.dayImage")} value={d.imageId} images={images} onChange={(v) => update({ imageId: v })} disabled={!canEdit} />
                  <ErrorText text={save.error(`itinerary.${i}`)} />
                </RowItem>
              );
            })}
          </RowList>
          <ErrorText text={save.error("itinerary")} />
        </Section>

        <Section title={t("structure.faqs")} description={t("structure.faqsHint")}
          actions={canEdit ? <Button variant="secondary" icon={<Plus className="size-4" />} onClick={() => setFaqs((all) => [...all, { id: null, key: key(), translations: {} }])}>{t("structure.addFaq")}</Button> : undefined}>
          {faqs.length === 0 ? <Hint>{t("structure.noFaqs")}</Hint> : null}
          <RowList>
            {faqs.map((f, i) => (
              <RowItem key={f.key}>
                <span style={{ fontSize: 13 }}>{f.translations.en?.question ?? (f.id ? t("structure.unwritten") : t("new"))}</span>
                {canEdit ? <RowTools i={i} count={faqs.length} onMove={(by) => setFaqs((all) => move(all, i, by))} onRemove={() => setFaqs((all) => all.filter((x) => x.key !== f.key))} /> : null}
              </RowItem>
            ))}
          </RowList>
          <ErrorText text={save.error("faqs")} />
        </Section>
      </fieldset>
      {canEdit ? <SaveBar hint={t("structure.saveHint")} busy={save.busy} label={t("structure.save")} /> : null}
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
    <form className="flex flex-col gap-5" onSubmit={submit} noValidate>
      {save.feedback}
      <fieldset disabled={!canEdit} className="flex flex-col gap-5" style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
        <Section title={t("structure.basics")}>
          <Grid min={170}>
            <Labelled label={t("structure.region")}><Input value={s.region ?? ""} maxLength={60} placeholder={t("placeholder.region")} onChange={(e) => setS((x) => ({ ...x, region: e.target.value }))} /></Labelled>
            <Labelled label={t("structure.latitude")} error={save.error("latitude")}><Input inputMode="decimal" value={s.lat} placeholder="12.0317" onChange={(e) => setS((x) => ({ ...x, lat: e.target.value }))} invalid={Boolean(save.error("latitude"))} /></Labelled>
            <Labelled label={t("structure.longitude")}><Input inputMode="decimal" value={s.lng} placeholder="39.0476" onChange={(e) => setS((x) => ({ ...x, lng: e.target.value }))} /></Labelled>
            <NumberField label={t("structure.sortOrder")} placeholder="0" value={s.sortOrder} onChange={(v) => setS((x) => ({ ...x, sortOrder: Number(v) }))} />
          </Grid>
          <Check label={t("structure.featured")} hint={t("structure.featuredHint")} checked={s.featured} onChange={(v) => setS((x) => ({ ...x, featured: v }))} />
          <ChipGroup label={t("structure.bestMonths")} value={s.bestMonths.map(String)} onChange={(v) => setS((x) => ({ ...x, bestMonths: v.map(Number) }))}
            options={months.map((m) => ({ value: String(m), label: new Date(2000, m - 1, 1).toLocaleString("en", { month: "short" }) }))} />
        </Section>

        <Section title={t("structure.images")} description={t("structure.imagesHint")}>
          <ImagePicker label={t("structure.cover")} value={s.coverImageId} images={images} onChange={(v) => setS((x) => ({ ...x, coverImageId: v }))} disabled={!canEdit} error={save.error("coverImageId")} />
          <GalleryPicker label={t("structure.gallery")} value={s.galleryImageIds} images={images} onChange={(v) => setS((x) => ({ ...x, galleryImageIds: v }))} disabled={!canEdit} error={save.error("galleryImageIds")} />
        </Section>

        <Section title={t("structure.attractions")} description={t("structure.attractionsHint")}
          actions={canEdit ? (
            <Button variant="secondary" icon={<Plus className="size-4" />}
              onClick={() => setRows((all) => [...all, { id: null, key: key(), kind: "church", latitude: null, longitude: null, unesco: false, imageId: null, translations: {} }])}>
              {t("structure.addAttraction")}
            </Button>
          ) : undefined}>
          {rows.length === 0 ? <Hint>{t("structure.noAttractions")}</Hint> : null}
          <RowList>
            {rows.map((r, i) => {
              const update = (patch: Partial<AttractionRow>) => setRows((all) => all.map((x) => (x.key === r.key ? { ...x, ...patch } : x)));
              return (
                <RowItem key={r.key} block>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <span style={{ fontWeight: 600 }}>{heading(r.translations.en) || (r.id ? t("structure.unwritten") : t("new"))}</span>
                      {r.unesco ? <Badge label="UNESCO" variant="info" /> : null}
                    </span>
                    {canEdit ? <RowTools i={i} count={rows.length} onMove={(by) => setRows((all) => move(all, i, by))} onRemove={() => setRows((all) => all.filter((x) => x.key !== r.key))} /> : null}
                  </div>
                  <Grid min={170}>
                    <SelectField label={t("structure.kind")} value={r.kind} onChange={(v) => update({ kind: v })} options={ATTRACTION_KINDS.map((k) => ({ value: k, label: t(`kind.${k}`) }))} />
                    <Labelled label={t("structure.latitude")}><Input inputMode="decimal" placeholder="12.0317" defaultValue={r.latitude ?? ""} onBlur={(e) => update({ latitude: num(e.target.value) })} /></Labelled>
                    <Labelled label={t("structure.longitude")}><Input inputMode="decimal" placeholder="39.0476" defaultValue={r.longitude ?? ""} onBlur={(e) => update({ longitude: num(e.target.value) })} /></Labelled>
                  </Grid>
                  <Check label={t("structure.unesco")} checked={r.unesco} onChange={(v) => update({ unesco: v })} />
                  <ImagePicker label={t("structure.attractionImage")} value={r.imageId} images={images} onChange={(v) => update({ imageId: v })} disabled={!canEdit} />
                  <ErrorText text={save.error(`attractions.${i}`)} />
                </RowItem>
              );
            })}
          </RowList>
          <ErrorText text={save.error("attractions")} />
        </Section>
      </fieldset>
      {canEdit ? <SaveBar hint={t("structure.saveHint")} busy={save.busy} label={t("structure.save")} /> : null}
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
    <form className="flex flex-col gap-5" onSubmit={submit} noValidate>
      {save.feedback}
      <fieldset disabled={!canEdit} className="flex flex-col gap-5" style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
        <Section title={t("festival.rule")} description={t("festival.ruleHint")}>
          <Grid min={180}>
            <Labelled label={t("structure.code")} error={save.error("code")}><Input value={s.code} maxLength={40} placeholder="timket" className="mono" onChange={(e) => set("code", e.target.value.toLowerCase())} /></Labelled>
            <SelectField label={t("festival.ruleKind")} value={s.rule} onChange={(v) => set("rule", v as "ethiopian" | "easter")}
              options={[{ value: "ethiopian", label: t("festival.ethiopian") }, { value: "easter", label: t("festival.easter") }]} />
            {s.rule === "ethiopian" ? (
              <>
                <SelectField label={t("festival.month")} value={String(s.ethiopianMonth)} onChange={(v) => set("ethiopianMonth", Number(v))}
                  options={ETHIOPIAN_MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))} />
                <NumberField label={t("festival.day")} min={1} max={s.ethiopianMonth === 13 ? 6 : 30} value={s.ethiopianDay} onChange={(v) => set("ethiopianDay", Number(v))} />
              </>
            ) : (
              <NumberField label={t("festival.easterOffset")} hint={t("festival.easterOffsetHint")} min={-100} max={100} value={s.easterOffsetDays} onChange={(v) => set("easterOffsetDays", Number(v))} />
            )}
            <NumberField label={t("festival.startOffset")} hint={t("festival.startOffsetHint")} min={-14} max={14} value={s.startOffsetDays} onChange={(v) => set("startOffsetDays", Number(v))} />
            <NumberField label={t("festival.length")} min={1} max={14} value={s.lengthDays} onChange={(v) => set("lengthDays", Number(v))} />
            <NumberField label={t("structure.sortOrder")} placeholder="0" value={s.sortOrder} onChange={(v) => set("sortOrder", Number(v))} />
          </Grid>
          <ErrorText text={save.error("rule")} />
          {places.length > 0 ? (
            <ChipGroup label={t("festival.places")} value={s.destinationIds} onChange={(v) => set("destinationIds", v)} options={places.map((p) => ({ value: p.id, label: p.name }))} />
          ) : null}
          <ErrorText text={save.error("destinationIds")} />
        </Section>
        <Section title={t("structure.images")} description={t("structure.imagesHint")}>
          <ImagePicker label={t("structure.cover")} value={s.coverImageId} images={images} onChange={(v) => set("coverImageId", v)} disabled={!canEdit} error={save.error("coverImageId")} />
          <GalleryPicker label={t("structure.gallery")} value={s.galleryImageIds} images={images} onChange={(v) => set("galleryImageIds", v)} disabled={!canEdit} error={save.error("galleryImageIds")} />
        </Section>
      </fieldset>
      {canEdit ? <SaveBar busy={save.busy} label={t("structure.save")} /> : null}
    </form>
  );
}
