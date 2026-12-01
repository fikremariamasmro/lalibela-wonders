"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { DataTable, StatusBadge, type Column } from "@lalibela/ui";
import { DEPARTURE_STATUSES, dollars, type Departure } from "@/lib/catalog";

type Row = Departure & Record<string, unknown>;
const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Every tour's upcoming departures; a row opens its tour's Departures tab. */
export function DepartureList({ locale, items }: { locale: string; items: Departure[] }) {
  const t = useTranslations("catalog");
  const router = useRouter();
  const columns: Column<Row>[] = [
    { key: "startDate", header: t("departure.dates"), sortable: true, render: (d) => <span style={{ fontWeight: 600 }}>{day(d.startDate)} → {day(d.endDate)}</span> },
    { key: "tourTitle", header: t("departure.tour"), sortable: true, render: (d) => <span className="flex flex-col"><span>{d.tourTitle ?? d.tourCode}</span><code className="mono" style={{ fontSize: 11, color: "var(--muted-foreground)" }}>{d.tourCode}</code></span> },
    {
      key: "seats", header: t("departure.seats"), render: (d) => (
        <span className="flex items-center gap-2" style={{ minWidth: 140 }}>
          <span className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ background: "var(--muted)" }}>
            <span className="block h-full rounded-full" style={{ width: `${d.seats ? Math.round((d.seatsHeld / d.seats) * 100) : 0}%`, background: d.full ? "var(--lw-warning)" : "var(--primary)" }} />
          </span>
          <span style={{ fontSize: 12, color: "var(--muted-foreground)", fontVariantNumeric: "tabular-nums" }}>{d.seatsHeld}/{d.seats}</span>
        </span>
      ),
    },
    { key: "priceCents", header: t("departure.price"), sortable: true, render: (d) => dollars(d.priceCents) },
    {
      key: "status", header: t("departure.statusLabel"), sortable: true, filterable: true,
      filterOptions: DEPARTURE_STATUSES.map((s) => ({ value: s, label: t(`departure.status.${s}`) })),
      render: (d) => <StatusBadge status={d.status} label={t(`departure.status.${d.status as (typeof DEPARTURE_STATUSES)[number]}`)} />,
    },
  ];
  return <DataTable<Row> columns={columns} data={items as Row[]} pageSize={25} storageKey="departures" emptyMessage={t("departure.noneUpcoming")}
    searchPlaceholder={t("departure.search")} onRowClick={(d) => router.push(`/${locale}/catalog/tours/${d.tourId}`)} />;
}
