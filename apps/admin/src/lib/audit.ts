/** The audit log's filters as they appear in the admin's address bar (docs/modules/audit/api-reference.md). */
export const AUDIT_FILTERS = ["from", "to", "action", "outcome", "actor", "entityType", "entityId", "correlationId"] as const;
export type AuditFilterKey = (typeof AUDIT_FILTERS)[number];
export type AuditFilters = Partial<Record<AuditFilterKey, string>>;

export const OUTCOMES = ["success", "change", "warning", "critical"] as const;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The filters from a query string or form, trimmed and capped; unknown keys are dropped. */
export function readFilters(get: (key: string) => string | null | undefined): AuditFilters {
  const filters: AuditFilters = {};
  for (const key of AUDIT_FILTERS) {
    const value = get(key)?.trim();
    if (!value || value.length > 100) continue;
    if ((key === "from" || key === "to") && !DAY.test(value)) continue;
    filters[key] = value;
  }
  return filters;
}

/** The filters as the API reads them: whole UTC days become an inclusive time range. */
export function toApi(filters: AuditFilters): Record<string, string> {
  const api: Record<string, string> = {};
  for (const [key, value] of Object.entries(filters)) {
    if (!value) continue;
    if (key === "from") api.from = `${value}T00:00:00Z`;
    else if (key === "to") api.to = `${value}T23:59:59.999Z`;
    else api[key] = value;
  }
  return api;
}

/** An address-bar query for the audit page with these filters (and anything extra). */
export function auditHref(locale: string, filters: AuditFilters, extra: Record<string, string> = {}): string {
  const query = new URLSearchParams({ ...(filters as Record<string, string>), ...extra }).toString();
  return `/${locale}/audit${query ? `?${query}` : ""}`;
}
