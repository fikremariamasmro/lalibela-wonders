"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  LOCALES, heading,
  type Departure, type DestinationStructure, type FestivalStructure, type PlaceOption, type RecordDetail, type RecordType, type TourStructure,
} from "@/lib/catalog";
import { Field } from "../form-bits";
import { useSave } from "./bits";
import { DeparturesPanel, FestivalDatesPanel, PricesForm, PublishPanel } from "./panels";
import { DestinationStructureForm, FestivalStructureForm, TourStructureForm } from "./structure-forms";
import { TranslationForm, type Child } from "./translation-form";

export interface Permissions { edit: boolean; publish: boolean; prices: boolean; departures: boolean }

type AnyDetail = RecordDetail<TourStructure> | RecordDetail<DestinationStructure> | RecordDetail<FestivalStructure>;

/** One record: structure, each language, prices or dates, and publishing, each saved on its own. */
export function RecordEditor({ type, record, places, festivals, departures, siteUrl, can }: {
  type: RecordType; record: AnyDetail; places: PlaceOption[]; festivals: { id: string; name: string }[];
  departures: Departure[]; siteUrl: string; can: Permissions;
}) {
  const t = useTranslations("catalog");
  const tabs = [
    { key: "structure", label: t("tab.structure") },
    ...LOCALES.map((l) => ({ key: l.code, label: l.name, status: record.locales[l.code]?.status ?? "missing" })),
    ...(type === "tour" ? [{ key: "prices", label: t("tab.prices") }, { key: "departures", label: t("tab.departures") }] : []),
    ...(type === "festival" ? [{ key: "dates", label: t("tab.dates") }] : []),
  ];
  const [tab, setTab] = useState("structure");
  const archived = record.status === "archived";
  const editable = can.edit && !archived;

  let days: Child[] = [], faqs: Child[] = [], attractions: Child[] = [];
  if (type === "tour") {
    const s = record.structure as TourStructure;
    days = s.itinerary.map((d) => ({ id: d.id, label: t("structure.day", { number: d.dayNumber }), translations: d.translations }));
    faqs = s.faqs.map((f, i) => ({ id: f.id, label: t("structure.question", { number: i + 1 }), translations: f.translations }));
  }
  if (type === "destination") {
    const s = record.structure as DestinationStructure;
    attractions = s.attractions.map((a, i) => ({ id: a.id, label: heading(a.translations.en) || t("structure.attractionN", { number: i + 1 }), translations: a.translations }));
  }

  return (
    <div className="lw-editor">
      <div className="lw-stack">
        <div role="tablist" aria-label={t("tab.label")} className="lw-tabs">
          {tabs.map((x) => (
            <button key={x.key} type="button" role="tab" id={`tab-${x.key}`} aria-controls={`panel-${x.key}`} aria-selected={tab === x.key}
              className="lw-tab" onClick={() => setTab(x.key)}>
              {x.label}
              {"status" in x ? <span className={`lw-dot lw-dot-${x.status}`} title={t(`locale.${x.status}`)}><span className="lw-visually-hidden">{t(`locale.${x.status}`)}</span></span> : null}
            </button>
          ))}
        </div>
        <p className="lw-hint">{t("tab.hint")}</p>
        {archived ? <p className="lw-alert lw-alert-info">{t("archivedReadOnly")}</p> : null}

        {/* Every panel stays mounted, so switching tabs keeps what was typed; each remounts after a save to show the saved record. */}
        <section role="tabpanel" id="panel-structure" aria-labelledby="tab-structure" hidden={tab !== "structure"}>
          {type === "tour" ? (
            <TourStructureForm key={record.version} id={record.id} version={record.version} structure={record.structure as TourStructure} images={record.images}
              places={places} festivals={festivals} canEdit={editable} />
          ) : type === "destination" ? (
            <DestinationStructureForm key={record.version} id={record.id} version={record.version} structure={record.structure as DestinationStructure} images={record.images} canEdit={editable} />
          ) : (
            <FestivalStructureForm key={record.version} id={record.id} version={record.version} structure={record.structure as FestivalStructure} images={record.images}
              places={places} canEdit={editable} />
          )}
        </section>
        {LOCALES.map((l) => (
          <section key={l.code} role="tabpanel" id={`panel-${l.code}`} aria-labelledby={`tab-${l.code}`} hidden={tab !== l.code}>
            <TranslationForm key={record.version} type={type} id={record.id} version={record.version} locale={l.code} localeName={l.name}
              state={record.locales[l.code] ?? { status: "missing", slug: null, formerSlugs: [] }} translations={record.translations}
              days={days} faqs={faqs} attractions={attractions} siteUrl={siteUrl} canEdit={editable} />
          </section>
        ))}
        {type === "tour" ? (
          <>
            <section role="tabpanel" id="panel-prices" aria-labelledby="tab-prices" hidden={tab !== "prices"}>
              <PricesForm key={record.version} id={record.id} version={record.version} prices={(record.structure as TourStructure).prices} canEdit={can.prices && !archived} />
            </section>
            <section role="tabpanel" id="panel-departures" aria-labelledby="tab-departures" hidden={tab !== "departures"}>
              <DeparturesPanel tourId={record.id} mode={(record.structure as TourStructure).mode} departures={departures} festivals={festivals} canManage={can.departures && !archived} />
            </section>
          </>
        ) : null}
        {type === "festival" ? (
          <section role="tabpanel" id="panel-dates" aria-labelledby="tab-dates" hidden={tab !== "dates"}>
            <FestivalDatesPanel key={record.version} festivalId={record.id} years={(record.structure as FestivalStructure).dates} canEdit={editable} />
          </section>
        ) : null}
      </div>
      <aside>
        <PublishPanel type={type} id={record.id} status={record.status} check={record.publish} canPublish={can.publish} />
      </aside>
    </div>
  );
}

/** A new record from its English title or name; opens it once made. */
export function CreateRecord({ type, locale }: { type: RecordType; locale: string }) {
  const t = useTranslations("catalog");
  const router = useRouter();
  const save = useSave();
  const [text, setText] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const result = await save.run<{ id: string }>(`/api/catalog/${type}s`, { heading: text });
    if (result?.data) router.push(`/${locale}/catalog/${type}s/${result.data.id}`);
  }
  return (
    <form className="lw-card lw-stack" onSubmit={submit} noValidate>
      <h2>{t(`new.${type}`)}</h2>
      {save.feedback}
      <Field label={t(type === "tour" ? "new.title" : "new.name")} name="heading" value={text} onChange={setText} error={save.error("heading", "code")} />
      <button type="submit" className="lw-button lw-button-small" disabled={save.busy || !text.trim()}>{t("new.create")}</button>
    </form>
  );
}
