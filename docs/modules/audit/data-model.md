# Data Model

The table lives in the Postgres schema `audit`. Its mapping (`AuditLogConfiguration`) and the
append-only trigger are in Shared and the `InitialFoundation` migration, because every module
writes to it. This module adds no tables.

## Tables

| Table | Purpose | Key Constraints |
|---|---|---|
| `audit.audit_log` | Every audited change | PK `id` (uuid v7, time-ordered). `action`, `entity_type`, `entity_id` required (≤ 100). `details` jsonb. `correlation_id` ≤ 64, `ip_address` ≤ 45. Trigger `audit_log_append_only` refuses update and delete. |

Columns: `id`, `actor_user_id` (nullable), `action`, `entity_type`, `entity_id`, `details`,
`correlation_id`, `ip_address`, `created_at_utc`. No `updated_at_utc` or `row_version`: rows never change.

## Indexing
- `(entity_type, entity_id, created_at_utc)`: an entity's history.
- `created_at_utc`: date ranges.
- `actor_user_id`: everything one person did.
- The primary key orders the log (uuid v7 follows time) and pages it with a cursor.
- Correlation id and action filters scan the time-ordered key. At this business's volume (thousands of rows a month) that is fast. Add an index if a search shows up in the slow-query log.

## Personal data
- The actor is a staff member, identified by id only. Their name is looked up when read.
- `ip_address` is the client's address. It is shown only to Admins, and needed to investigate sign-ins and fraud (legitimate interest, GDPR art. 6(1)(f)). This is recorded in the privacy notice.
- Customers appear only as record ids, so a customer's erasure request is met in the owning module without touching the log.

## Retention
Kept for the life of the business: the log is the record for accounting and disputes. Revisit if the
table passes a few million rows (partition by year).
