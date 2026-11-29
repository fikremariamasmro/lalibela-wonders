# Audit

## Purpose
Answers "who changed what, when, and from which request" for every change to prices, bookings,
payments, orders, content and staff accounts. Admins use it to investigate a complaint, a wrong
price or a suspicious sign-in, and to hand an extract to an accountant or an auditor.

## Scope
In scope:
- The append-only audit log every module writes in the same save as its change ([ADR 0012](../../architecture/decisions/0012-audit-and-traceability.md)). The write side (`ModuleDbContext.Audit(...)`, the `audit.audit_log` table and its trigger) lives in `LalibelaWonders.Shared`, so a module can audit without referencing this one.
- The **action catalogue**: each module declares its action codes with a description and an outcome (`IAuditActionCatalog`), so the log reads in words and can be filtered by outcome.
- Search of the log in the admin: by time, module or action, outcome, who, record, and request (correlation id).
- An entity's history (every row for one record), linked from the module screens that show the record.
- CSV export of a search, itself audited.
- The architecture tests that keep auditing honest: every command method audits or says why not; every action code written is declared; query handlers never audit or save.

Out of scope:
- Application logs, traces and metrics ([Observability](../../standards/observability.md)).
- Per-module history panels with their own permissions (each module adds these with its screens; see [workflows](workflows.md#entity-history)).
- Retention and deletion: the log is kept for the life of the business. Personal data is masked when written, so it doesn't need erasing (see [data model](data-model.md#personal-data)).

## Ownership
- Module code: `audit`
- API project: `api/src/LalibelaWonders.Modules.Audit`
- Admin feature: `apps/admin/src/app/[locale]/(app)/audit`
- Public surface: none
- Postgres schema: `audit` (table owned by Shared, read by this module)
- Owner: tech lead
- Status: in-progress (Phase 1.1)

## Module Rules
- References only `LalibelaWonders.Shared`. Actor names come from Identity through `IStaffNames` (Shared), never from Identity's tables.
- Reads only. The one command is the export, because taking the log out of the platform is itself an audited action.
- Every handler checks its permission; both are Admin-only.

## Documents
- [Domain Model](domain-model.md)
- [Data Model](data-model.md)
- [API Reference](api-reference.md)
- [Permissions](permissions.md)
- [Workflows](workflows.md)
- [Changelog](changelog.md)
