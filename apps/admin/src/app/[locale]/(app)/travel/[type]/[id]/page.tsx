import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { publicUrl } from "@lalibela/site-config";
import { ArrowLeft } from "lucide-react";
import { RecordEditor } from "@/components/catalog/record-editor";
import { PageHeader } from "@/components/shell/page-header";
import { Alert } from "@/components/form-bits";
import { apiFetch } from "@/lib/api";
import {
  heading, isRecordPlural, singular,
  type Departure, type DestinationStructure, type PlaceOption, type RecordDetail, type RecordSummary, type TourStructure,
} from "@/lib/catalog";
import { accessToken, can, requireMe } from "@/lib/session";

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("catalog"))("editor") };
}

/** One tour, destination or festival with everything that can be changed on it (docs/modules/catalog/workflows.md). */
export default async function CatalogRecordPage({ params }: { params: Promise<{ locale: string; type: string; id: string }> }) {
  const { locale, type, id } = await params;
  if (!isRecordPlural(type) || !GUID.test(id)) notFound();
  const me = await requireMe(locale);
  if (!can(me, "catalog.view")) notFound();
  const t = await getTranslations("catalog");
  const token = await accessToken();
  const kind = singular(type);

  const result = await apiFetch<RecordDetail<unknown>>(`/api/v1/catalog/${type}/${id}`, { token });
  if (result.status === 404) notFound();
  const record = result.body.data;
  if (!record) return <Alert kind="error">{result.body.message}</Alert>;

  // What the forms pick from: places (with their attractions, for itinerary days) and festivals.
  let places: PlaceOption[] = [];
  let festivals: { id: string; name: string }[] = [];
  let departures: Departure[] = [];
  if (kind !== "destination") {
    const list = (await apiFetch<RecordSummary[]>("/api/v1/catalog/destinations", { token })).body.data ?? [];
    const details = kind === "tour"
      ? await Promise.all(list.map((d) => apiFetch<RecordDetail<DestinationStructure>>(`/api/v1/catalog/destinations/${d.id}`, { token })))
      : [];
    places = list.map((d, i) => ({
      id: d.id, name: d.heading ?? d.id, status: d.status,
      attractions: (details[i]?.body.data?.structure.attractions ?? []).map((a) => ({ id: a.id, name: heading(a.translations.en) || t("structure.unwritten") })),
    }));
  }
  if (kind === "tour") {
    const [festivalList, departureList] = await Promise.all([
      apiFetch<RecordSummary[]>("/api/v1/catalog/festivals", { token }),
      apiFetch<Departure[]>(`/api/v1/catalog/departures?tourId=${id}`, { token }),
    ]);
    festivals = (festivalList.body.data ?? []).map((f) => ({ id: f.id, name: f.heading ?? f.code ?? f.id }));
    departures = departureList.body.data ?? [];
  }

  const title = record.heading ?? t("untitled");
  const code = kind === "tour" ? (record.structure as TourStructure).code : null;
  return (
    <div>
      <PageHeader title={title} description={code ? `${code} · ${t(`status.${record.status}`)}` : t(`status.${record.status}`)}
        back={<Link href={`/${locale}/travel/${type}`} className="inline-flex w-fit items-center gap-1.5 hover:underline" style={{ fontSize: 12, fontWeight: 600, color: "var(--muted-foreground)" }}><ArrowLeft className="size-3.5" />{t(`list.${type}`)}</Link>} />
      <RecordEditor type={kind} record={record as never} places={places} festivals={festivals} departures={departures} siteUrl={publicUrl("web")}
        can={{
          edit: can(me, "catalog.edit"), publish: can(me, "catalog.publish"),
          prices: can(me, "catalog.prices.manage"), departures: can(me, "catalog.departures.manage"),
        }} />
    </div>
  );
}
