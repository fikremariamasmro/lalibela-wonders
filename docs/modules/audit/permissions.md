# Permissions

## Permission Codes

| Code | Purpose | Sensitive |
|---|---|---|
| `audit.log.view` | Search the audit log and see a record's history | Yes (who did what, IP addresses) |
| `audit.log.export` | Download a search as CSV | Yes (the data leaves the platform) |

## Role Mapping

| Role | Permissions |
|---|---|
| Admin | both |
| Editor, BookingsManager, ShopManager, Guide | none |

Module history panels for other roles come with those modules' screens. Each panel shows only its
own module's actions for a record the user can already see, through that module's own query.

## UI Rules
- "Audit log" appears in the navigation only with `audit.log.view`. The page answers 404 without it.
- "History" links on module screens (team members first) appear only with `audit.log.view`.
- "Export CSV" appears only with `audit.log.export`.
