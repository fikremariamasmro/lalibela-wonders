import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { apiFetch } from "@/lib/api";
import { AUDIT_FILTERS, OUTCOMES, auditHref, readFilters, toApi, type AuditFilters } from "@/lib/audit";
import { accessToken, can, requireMe } from "@/lib/session";

interface Actor { id: string; name: string | null; email: string | null }
interface Entry {
  id: string; createdAtUtc: string; action: string; module: string; description: string; outcome: string;
  actor: Actor | null; entityType: string; entityId: string; details: unknown; correlationId: string | null; ipAddress: string | null;
}
interface Action { code: string; module: string; description: string; outcome: string }
interface StaffUser { id: string; fullName: string; email: string }

const ICON: Record<string, string> = { success: "✓", change: "•", warning: "!", critical: "✕" };

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("audit"))("title") };
}

/** Who changed what, when, and from which request (docs/modules/audit/workflows.md). Admins only. */
export default async function AuditPage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const me = await requireMe(locale);
  if (!can(me, "audit.log.view")) notFound();
  const t = await getTranslations("audit");
  const format = await getFormatter();
  const token = await accessToken();

  const one = (key: string) => (typeof query[key] === "string" ? (query[key] as string) : undefined);
  const filters = readFilters(one);
  const cursor = one("cursor");
  const api = new URLSearchParams({ ...toApi(filters), limit: "50", ...(cursor && cursor.length <= 64 ? { cursor } : {}) });

  const [entries, actions, staff] = await Promise.all([
    apiFetch<{ items: Entry[]; nextCursor: string | null }>(`/api/v1/audit/entries?${api}`, { token }),
    apiFetch<Action[]>("/api/v1/audit/actions", { token }),
    can(me, "identity.user.view") ? apiFetch<{ items: StaffUser[] }>("/api/v1/identity/users?limit=100", { token }) : null,
  ]);
  const rows = entries.body.data?.items ?? [];
  const next = entries.body.data?.nextCursor ?? null;
  const catalogue = actions.body.data ?? [];
  const modules = [...new Set(catalogue.map((a) => a.module))];
  const moduleName = (code: string) => (t.has(`module.${code}`) ? t(`module.${code}`) : code);
  const filtered = AUDIT_FILTERS.some((key) => filters[key]);
  const history = (type: string, id: string): AuditFilters => ({ entityType: type, entityId: id });

  return (
    <div className="lw-stack">
      <div className="lw-title-row">
        <h1>{t("title")}</h1>
        {can(me, "audit.log.export") ? (
          <form method="post" action="/api/audit/export">
            <input type="hidden" name="locale" value={locale} />
            {AUDIT_FILTERS.map((key) => (filters[key] ? <input key={key} type="hidden" name={key} value={filters[key]} /> : null))}
            <button type="submit" className="lw-button lw-button-quiet lw-button-small">{t("export")}</button>
          </form>
        ) : null}
      </div>
      <p className="lw-hint">{t("lead")}</p>
      {one("exportError") ? <p className="lw-alert lw-alert-error" role="alert">{t("exportFailed")}</p> : null}

      <form method="get" action={`/${locale}/audit`} className="lw-filters" aria-label={t("filters")}>
        <div className="lw-field">
          <label htmlFor="from">{t("from")}</label>
          <input id="from" name="from" type="date" defaultValue={filters.from} />
        </div>
        <div className="lw-field">
          <label htmlFor="to">{t("to")}</label>
          <input id="to" name="to" type="date" defaultValue={filters.to} />
        </div>
        <div className="lw-field">
          <label htmlFor="action">{t("what")}</label>
          <select id="action" name="action" defaultValue={filters.action ?? ""}>
            <option value="">{t("everything")}</option>
            {modules.map((m) => (
              <optgroup key={m} label={moduleName(m)}>
                <option value={`${m}.`}>{t("allIn", { module: moduleName(m) })}</option>
                {catalogue.filter((a) => a.module === m).map((a) => <option key={a.code} value={a.code}>{a.description}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="lw-field">
          <label htmlFor="outcome">{t("outcome")}</label>
          <select id="outcome" name="outcome" defaultValue={filters.outcome ?? ""}>
            <option value="">{t("anyOutcome")}</option>
            {OUTCOMES.map((o) => <option key={o} value={o}>{t(`outcomes.${o}`)}</option>)}
          </select>
        </div>
        <div className="lw-field">
          <label htmlFor="actor">{t("who")}</label>
          <select id="actor" name="actor" defaultValue={filters.actor ?? ""}>
            <option value="">{t("anyone")}</option>
            <option value="system">{t("system")}</option>
            {(staff?.body.data?.items ?? []).map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
          </select>
        </div>
        <div className="lw-field">
          <label htmlFor="entityType">{t("recordType")}</label>
          <input id="entityType" name="entityType" defaultValue={filters.entityType} maxLength={100} placeholder="user" />
        </div>
        <div className="lw-field">
          <label htmlFor="entityId">{t("recordId")}</label>
          <input id="entityId" name="entityId" defaultValue={filters.entityId} maxLength={100} />
        </div>
        <div className="lw-field">
          <label htmlFor="correlationId">{t("requestId")}</label>
          <input id="correlationId" name="correlationId" defaultValue={filters.correlationId} maxLength={100} />
        </div>
        <div className="lw-row-actions">
          <button type="submit" className="lw-button lw-button-small">{t("search")}</button>
          {filtered ? <a className="lw-button lw-button-quiet lw-button-small" href={`/${locale}/audit`}>{t("clear")}</a> : null}
        </div>
      </form>
      <p className="lw-hint">{t("utc")}</p>

      {!entries.body.success ? <p className="lw-alert lw-alert-error" role="alert">{entries.body.message}</p> : null}
      {entries.body.success && rows.length === 0 ? <p className="lw-alert lw-alert-info">{t("empty")}</p> : null}

      {rows.length > 0 ? (
        <div className="lw-table-wrap">
          <table className="lw-table">
            <caption className="lw-visually-hidden">{t("caption")}</caption>
            <thead>
              <tr><th scope="col">{t("when")}</th><th scope="col">{t("who")}</th><th scope="col">{t("what")}</th><th scope="col">{t("record")}</th><th scope="col">{t("outcome")}</th><th scope="col">{t("more")}</th></tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id}>
                  <td><time dateTime={e.createdAtUtc}>{format.dateTime(new Date(e.createdAtUtc), { dateStyle: "medium", timeStyle: "medium", timeZone: "UTC" })}</time></td>
                  <td>
                    {e.actor ? (
                      <a href={auditHref(locale, { actor: e.actor.id })}>{e.actor.name ?? t("formerStaff")}</a>
                    ) : t("system")}
                    {e.actor?.email ? <><br /><span className="lw-hint">{e.actor.email}</span></> : null}
                  </td>
                  <td>{e.description}<br /><span className="lw-code">{e.action}</span></td>
                  <td>
                    <a href={auditHref(locale, history(e.entityType, e.entityId))} aria-label={t("historyOf", { type: e.entityType })}>{e.entityType}</a>
                    <br /><span className="lw-code">{e.entityId}</span>
                  </td>
                  <td><span className={`lw-badge lw-badge-${e.outcome}`}><span aria-hidden="true">{ICON[e.outcome] ?? "•"} </span>{t(`outcomes.${OUTCOMES.includes(e.outcome as (typeof OUTCOMES)[number]) ? e.outcome : "change"}`)}</span></td>
                  <td>
                    <details className="lw-more">
                      <summary>{t("details")}</summary>
                      {e.details !== null ? <pre className="lw-json">{JSON.stringify(e.details, null, 2)}</pre> : <p className="lw-hint">{t("noDetails")}</p>}
                      <dl>
                        <dt>{t("requestId")}</dt>
                        <dd>{e.correlationId ? <a href={auditHref(locale, { correlationId: e.correlationId })}>{e.correlationId}</a> : "—"}</dd>
                        <dt>{t("ip")}</dt>
                        <dd>{e.ipAddress ?? "—"}</dd>
                      </dl>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <nav aria-label={t("pages")} className="lw-row-actions">
        {cursor ? <a className="lw-button lw-button-quiet lw-button-small" href={auditHref(locale, filters)}>{t("newest")}</a> : null}
        {next ? <a className="lw-button lw-button-quiet lw-button-small" href={auditHref(locale, filters, { cursor: next })}>{t("older")}</a> : null}
      </nav>
    </div>
  );
}
