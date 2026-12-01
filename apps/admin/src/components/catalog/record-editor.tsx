"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { TabPanel, Tabs } from "@lalibela/ui";
import {
  LOCALES, heading,
  type Departure, type DestinationStructure, type FestivalStructure, type PlaceOption, type RecordDetail, type RecordType, type TourStructure,
} from "@/lib/catalog";
import { Alert } from "../form-bits";
import { DeparturesPanel, FestivalDatesPanel, PricesForm, PublishPanel } from "./panels";
import { DestinationStructureForm, FestivalStructureForm, TourStructureForm } from "./structure-forms";
import { TranslationForm, type Child } from "./translation-form";

export interface Permissions { edit: boolean; publish: boolean; prices: boolean; departures: boolean }

type AnyDetail = RecordDetail<TourStructure> | RecordDetail<DestinationStructure> | RecordDetail<FestivalStructure>;

const DOT = { reviewed: "var(--lw-success)", draft: "var(--lw-warning)", missing: "var(--border)" } as const;

/** One record: structure, each language, prices or dates, and publishing, each saved on its own. */
export function RecordEditor({ type, record, places, festivals, departures, siteUrl, can }: {
  type: RecordType; record: AnyDetail; places: PlaceOption[]; festivals: { id: string; name: string }[];
  departures: Departure[]; siteUrl: string; can: Permissions;
}) {
  const t = useTranslations("catalog");
  const tabs = [
    { value: "structure", label: t("tab.structure") },
    ...LOCALES.map((l) => {
      const status = record.locales[l.code]?.status ?? "missing";
      return {
        value: l.code,
        label: <span className="flex items-center gap-1.5"><span aria-hidden style={{ width: 8, height: 8, borderRadius: 4, background: DOT[status] }} />{l.name}<span className="sr-only"> ({t(`locale.${status}`)})</span></span>,
      };
    }),
    ...(type === "tour" ? [{ value: "prices", label: t("tab.prices") }, { value: "departures", label: t("tab.departures"), badge: departures.length || undefined }] : []),
    ...(type === "festival" ? [{ value: "dates", label: t("tab.dates") }] : []),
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
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="flex min-w-0 flex-col gap-5">
        <Tabs label={t("tab.label")} items={tabs} value={tab} onChange={setTab} idPrefix="record" />
        {archived ? <Alert kind="info">{t("archivedReadOnly")}</Alert> : null}

        {/* Every panel stays mounted, so switching tabs keeps what was typed; each remounts after a save to show the saved record. */}
        <TabPanel value="structure" idPrefix="record" className={tab === "structure" ? "" : "hidden"}>
          {type === "tour" ? (
            <TourStructureForm key={record.version} id={record.id} version={record.version} structure={record.structure as TourStructure} images={record.images}
              places={places} festivals={festivals} canEdit={editable} />
          ) : type === "destination" ? (
            <DestinationStructureForm key={record.version} id={record.id} version={record.version} structure={record.structure as DestinationStructure} images={record.images} canEdit={editable} />
          ) : (
            <FestivalStructureForm key={record.version} id={record.id} version={record.version} structure={record.structure as FestivalStructure} images={record.images}
              places={places} canEdit={editable} />
          )}
        </TabPanel>
        {LOCALES.map((l) => (
          <TabPanel key={l.code} value={l.code} idPrefix="record" className={tab === l.code ? "" : "hidden"}>
            <TranslationForm key={record.version} type={type} id={record.id} version={record.version} locale={l.code} localeName={l.name}
              state={record.locales[l.code] ?? { status: "missing", slug: null, formerSlugs: [] }} translations={record.translations}
              days={days} faqs={faqs} attractions={attractions} siteUrl={siteUrl} canEdit={editable} />
          </TabPanel>
        ))}
        {type === "tour" ? (
          <>
            <TabPanel value="prices" idPrefix="record" className={tab === "prices" ? "" : "hidden"}>
              <PricesForm key={record.version} id={record.id} version={record.version} prices={(record.structure as TourStructure).prices} canEdit={can.prices && !archived} />
            </TabPanel>
            <TabPanel value="departures" idPrefix="record" className={tab === "departures" ? "" : "hidden"}>
              <DeparturesPanel tourId={record.id} mode={(record.structure as TourStructure).mode} departures={departures} festivals={festivals} canManage={can.departures && !archived} />
            </TabPanel>
          </>
        ) : null}
        {type === "festival" ? (
          <TabPanel value="dates" idPrefix="record" className={tab === "dates" ? "" : "hidden"}>
            <FestivalDatesPanel key={record.version} festivalId={record.id} years={(record.structure as FestivalStructure).dates} canEdit={editable} />
          </TabPanel>
        ) : null}
      </div>
      <aside className="flex flex-col gap-4 xl:sticky xl:top-0">
        <PublishPanel type={type} id={record.id} status={record.status} check={record.publish} canPublish={can.publish} />
        <p style={{ margin: 0, fontSize: 12, color: "var(--muted-foreground)", lineHeight: 1.5, padding: "0 4px" }}>{t("tab.hint")}</p>
      </aside>
    </div>
  );
}
