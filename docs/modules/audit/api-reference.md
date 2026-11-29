# API Reference

All endpoints follow [API Standards](../../api/api-standards.md). The admin's server calls them
with the signed-in user's access token.

## Route Groups
- Staff (permission-checked): `/api/v1/audit`

## Endpoints

| Method | Route | Permission | Purpose |
|---|---|---|---|
| GET | `/entries` | `audit.log.view` | Search the log, newest first, cursor-paged |
| GET | `/actions` | `audit.log.view` | The action catalogue: code, module, description, outcome. Used for the filters. |
| POST | `/exports` | `audit.log.export` | The same search as CSV (`text/csv`), at most 10,000 rows; audited as `audit.log.exported` |

### Search filters (`GET /entries` query, `POST /exports` JSON body)

| Field | Meaning |
|---|---|
| `from`, `to` | ISO 8601 times, inclusive |
| `action` | A whole code (`identity.user.invited`) or a prefix ending in `.` (`identity.`, `identity.user.`) |
| `outcome` | `success`, `change`, `warning` or `critical`, from the catalogue |
| `actor` | A staff user id; `system` for rows with no actor |
| `entityType`, `entityId` | One kind of record, or one record's history |
| `correlationId` | Every change made by one request |
| `cursor`, `limit` | Paging as in the API standards (`limit` ≤ 100, default 50); not on exports |

### Entry

```json
{
  "id": "0193…", "createdAtUtc": "2026-11-29T14:03:11Z",
  "action": "identity.user.invited", "module": "identity",
  "description": "Invited a staff member", "outcome": "success",
  "actor": { "id": "0193…", "name": "Dave Admin", "email": "dave@…" },
  "entityType": "user", "entityId": "0193…",
  "details": { "roles": ["Guide"] },
  "correlationId": "4bf9…", "ipAddress": "203.0.113.7"
}
```

`actor` is null for the system. `details` is the stored JSON, or null.

## Validation
- `from` after `to`, an unknown outcome, an `actor` that isn't a uuid or `system`, or a text filter over 100 characters: 400.
- Export over 10,000 rows: 400 asking to narrow the search. Nothing is audited.

## CSV
- Columns: Time (UTC), Who, Outcome, Action, Description, Record type, Record id, Details, Request id, IP address.
- UTF-8 with a byte-order mark (opens correctly in Excel). Fields are quoted as RFC 4180 requires. A cell starting with `=`, `+`, `-`, `@`, tab or carriage return gets a leading `'`, so a spreadsheet won't run it as a formula (CSV injection).
- File name `lalibela-wonders-audit-<yyyyMMdd-HHmmss>.csv`.
