import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { apiFetch } from "@/lib/api";
import { DEPARTURE_STATUSES, dollars, type Departure } from "@/lib/catalog";
import { accessToken, can, requireMe } from "@/lib/session";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("catalog"))("list.departures") };
}

/** Every tour's upcoming departures in date order, with seats and status; changes are made on the tour. */
export default async function DeparturesPage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const me = await requireMe(locale);
  if (!can(me, "catalog.view")) notFound();
  const t = await getTranslations("catalog");
  const query = await searchParams;
  const one = (k: string) => (typeof query[k] === "string" ? (query[k] as string) : "");
  const filters: Record<string, string> = {};
  if (DATE.test(one("from"))) filters.from = one("from");
  if (DATE.test(one("to"))) filters.to = one("to");
  if ((DEPARTURE_STATUSES as readonly string[]).includes(one("status"))) filters.status = one("status");
  const result = await apiFetch<Departure[]>(`/api/v1/catalog/departures?${new URLSearchParams(filters)}`, { token: await accessToken() });
  const items = result.body.data ?? [];

  return (
    <div className="lw-stack">
      <p><a className="lw-link" href={`/${locale}/catalog/tours`}>← {t("list.tours")}</a></p>
      <h1>{t("list.departures")}</h1>
      <p className="lw-hint">{t("lead.departures")}</p>
      <form method="get" action={`/${locale}/catalog/departures`} className="lw-filters" aria-label={t("filters")}>
        <div className="lw-field"><label htmlFor="from">{t("departure.from")}</label><input id="from" name="from" type="date" defaultValue={filters.from} /></div>
        <div className="lw-field"><label htmlFor="to">{t("departure.to")}</label><input id="to" name="to" type="date" defaultValue={filters.to} /></div>
        <div className="lw-field">
          <label htmlFor="status">{t("departure.statusLabel")}</label>
          <select id="status" name="status" defaultValue={filters.status ?? ""}>
            <option value="">{t("any")}</option>
            {DEPARTURE_STATUSES.map((s) => <option key={s} value={s}>{t(`departure.status.${s}`)}</option>)}
          </select>
        </div>
        <div className="lw-row-actions"><button type="submit" className="lw-button lw-button-small">{t("apply")}</button></div>
      </form>
      {!result.body.success ? <p className="lw-alert lw-alert-error" role="alert">{result.body.message}</p> : null}
      {result.body.success && items.length === 0 ? <p className="lw-alert lw-alert-info">{t("departure.noneUpcoming")}</p> : null}
      {items.length > 0 ? (
        <div className="lw-table-wrap">
          <table className="lw-table">
            <thead>
              <tr>
                <th scope="col">{t("departure.dates")}</th><th scope="col">{t("departure.tour")}</th><th scope="col">{t("departure.seats")}</th>
                <th scope="col">{t("departure.price")}</th><th scope="col">{t("departure.statusLabel")}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((d) => (
                <tr key={d.id}>
                  <td>{d.startDate} → {d.endDate}</td>
                  <td><a className="lw-link" href={`/${locale}/catalog/tours/${d.tourId}`}>{d.tourTitle ?? d.tourCode}</a> <span className="lw-hint">{d.tourCode}</span></td>
                  <td>{t("departure.seatsLine", { held: d.seatsHeld, seats: d.seats, free: d.freeSeats })}</td>
                  <td>{dollars(d.priceCents)}</td>
                  <td><span className={`lw-badge lw-badge-${d.status === "cancelled" ? "deactivated" : d.full ? "warning" : "active"}`}>{t(`departure.status.${d.status as (typeof DEPARTURE_STATUSES)[number]}`)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
