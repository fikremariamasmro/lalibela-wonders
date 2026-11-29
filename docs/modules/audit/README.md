# Audit

## Purpose
Answers "who changed what, when, and from which request" for every change to prices, bookings,
payments, orders, content and users.

## Scope
In scope:
- Append-only audit log written by every module in the same save as its change ([ADR 0012](../../architecture/decisions/0012-audit-and-traceability.md))
- Entity history and audit search in the admin

Out of scope:
- Application logs and traces ([Observability](../../standards/observability.md))

## Ownership
- Module code: `audit` · API: `api/src/LalibelaWonders.Modules.Audit` · Admin: `apps/admin/src/features/audit` · Schema: `audit`
- Phase: 1.1 · Status: planned

## Key entities
AuditEntry: actor, action code, entity type and id, changed fields before/after (personal data masked), correlation id, IP, time. Update and delete refused by a trigger.
