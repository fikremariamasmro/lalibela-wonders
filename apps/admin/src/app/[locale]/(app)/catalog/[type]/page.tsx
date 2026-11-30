import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { CreateRecord } from "@/components/catalog/record-editor";
import { apiFetch } from "@/lib/api";
import { LOCALES, isRecordPlural, singular, type RecordSummary } from "@/lib/catalog";
import { accessToken, can, requireMe } from "@/lib/session";

export async function generateMetadata({ params }: { params: Promise<{ type: string }> }): Promise<Metadata> {
  const { type } = await params;
  return { title: isRecordPlural(type) ? (await getTranslations("catalog"))(`list.${type}`) : undefined };
}

/** Tours, destinations or festivals: status and languages at a glance, filters, and a new draft. */
export default async function CatalogListPage({ params, searchParams }: {
  params: Promise<{ locale: string; type: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, type } = await params;
  if (!isRecordPlural(type)) notFound();
  const me = await requireMe(locale);
  if (!can(me, "catalog.view")) notFound();
  const t = await getTranslations("catalog");
  const query = await searchParams;
  const one = (k: string) => (typeof query[k] === "string" ? (query[k] as string).trim().slice(0, 100) : "");
  const filters = Object.fromEntries([["status", one("status")], ["search", one("search")]].filter(([, v]) => v)) as Record<string, string>;
  const result = await apiFetch<RecordSummary[]>(`/api/v1/catalog/${type}?${new URLSearchParams(filters)}`, { token: await accessToken() });
  const items = result.body.data ?? [];
  const kind = singular(type);

  return (
    <div className="lw-stack">
      <nav aria-label={t("sections")} className="lw-row-actions">
        {(["tours", "destinations", "festivals"] as const).map((x) => (
          <a key={x} href={`/${locale}/catalog/${x}`} className={`lw-button lw-button-small ${x === type ? "" : "lw-button-quiet"}`} aria-current={x === type ? "page" : undefined}>{t(`list.${x}`)}</a>
        ))}
        <a href={`/${locale}/catalog/departures`} className="lw-button lw-button-small lw-button-quiet">{t("list.departures")}</a>
      </nav>
      <h1>{t(`list.${type}`)}</h1>
      <p className="lw-hint">{t(`lead.${type}`)}</p>
      {can(me, "catalog.edit") ? <CreateRecord type={kind} locale={locale} /> : null}

      <form method="get" action={`/${locale}/catalog/${type}`} className="lw-filters" aria-label={t("filters")}>
        <div className="lw-field">
          <label htmlFor="search">{t("search")}</label>
          <input id="search" name="search" type="search" defaultValue={filters.search} maxLength={100} />
        </div>
        <div className="lw-field">
          <label htmlFor="status">{t("statusLabel")}</label>
          <select id="status" name="status" defaultValue={filters.status ?? ""}>
            <option value="">{t("notArchived")}</option>
            {(["draft", "published", "archived"] as const).map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
          </select>
        </div>
        <div className="lw-row-actions">
          <button type="submit" className="lw-button lw-button-small">{t("apply")}</button>
          {Object.keys(filters).length > 0 ? <a className="lw-button lw-button-quiet lw-button-small" href={`/${locale}/catalog/${type}`}>{t("clear")}</a> : null}
        </div>
      </form>

      {!result.body.success ? <p className="lw-alert lw-alert-error" role="alert">{result.body.message}</p> : null}
      {result.body.success && items.length === 0 ? <p className="lw-alert lw-alert-info">{t("empty")}</p> : null}
      {items.length > 0 ? (
        <div className="lw-table-wrap">
          <table className="lw-table">
            <thead>
              <tr>
                <th scope="col"><span className="lw-visually-hidden">{t("cover")}</span></th>
                <th scope="col">{t("name")}</th>
                <th scope="col">{t("statusLabel")}</th>
                <th scope="col">{t("languages")}</th>
                {type === "tours" ? <th scope="col">{t("structure.days")}</th> : null}
                <th scope="col">{t("updated")}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id}>
                  <td>
                    {/* eslint-disable-next-line @next/next/no-img-element -- a stored variant, already sized */}
                    {r.preview ? <img src={r.preview} alt="" width={64} height={48} className="lw-list-thumb" loading="lazy" /> : <span className="lw-thumb lw-thumb-empty" style={{ width: 64, height: 48 }} aria-hidden="true" />}
                  </td>
                  <td>
                    <a className="lw-link" href={`/${locale}/catalog/${type}/${r.id}`}>{r.heading ?? t("untitled")}</a>
                    {r.code ? <span className="lw-hint"> {r.code}</span> : null}
                    {r.featured ? <span className="lw-badge lw-badge-success">{t("structure.featured")}</span> : null}
                  </td>
                  <td><span className={`lw-badge lw-badge-${r.status === "published" ? "active" : r.status === "archived" ? "deactivated" : "pending"}`}>{t(`status.${r.status}`)}</span></td>
                  <td>
                    {LOCALES.map((l) => (
                      <span key={l.code} className={`lw-locale lw-locale-${r.locales[l.code]}`} title={`${l.name}: ${t(`locale.${r.locales[l.code]}`)}`}>
                        {l.code.toUpperCase()}<span className="lw-visually-hidden">: {t(`locale.${r.locales[l.code]}`)}</span>
                      </span>
                    ))}
                    {r.status === "published" && Object.values(r.locales).includes("draft") ? <span className="lw-hint"> {t("needsUpdate")}</span> : null}
                  </td>
                  {type === "tours" ? <td>{r.days}</td> : null}
                  <td><time dateTime={r.updatedAtUtc}>{new Date(r.updatedAtUtc).toLocaleDateString("en-GB")}</time></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
