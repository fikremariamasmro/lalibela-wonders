# Changelog

## Unreleased
- 2026-12-01: Admin audit log redone as BranaPay's: a table with an outcome edge and badge, filters in a drawer with removable chips (still in the address bar), the entry opening in a side panel (entry and details tabs, copyable ids, record history, same request, by this person), Export CSV beside Filters. Under Settings in the menu.
- 2026-11-29: Full module documentation (domain, data, API, permissions, workflows).
- 2026-11-29: Module built (Phase 1.1).
  - Shared: `IAuditActionCatalog` with `AuditActionDefinition` and `AuditOutcome`, `[NotAudited]`, `AuditEntries.Details(...)`
    for details JSON, `IStaffNames` (implemented by Identity).
  - API: `GET /entries` (filters, cursor paging, actor names, outcome in words), `GET /actions`, `POST /exports`
    (CSV, at most 10,000 rows, formula cells neutralised, itself audited). The catalogue is validated at startup.
  - Admin: Audit log page with filters kept in the address bar, entry details (JSON, request id, IP), links to
    a record's history, one request's changes and one person's actions; CSV export; Team rows link to history.
  - Architecture tests: every public command method audits or carries `[NotAudited]`; query handlers never write;
    audit calls use constants; every constant is declared by its own module, and only those.
  - Tests: CSV, catalogue and filter unit tests; 8 integration tests on Postgres (permissions, history in words,
    correlation, paging, outcomes, validation, catalogue, export); end-to-end through the admin on the local stack.
- Not yet: history panels on module screens for non-admin roles (with Catalog and Bookings); search inside details.
