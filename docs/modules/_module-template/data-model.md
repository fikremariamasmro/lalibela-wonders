# Data Model

Tables live in the module's own Postgres schema `<module-code>`.

## Tables

| Table | Purpose | Key Constraints |
|---|---|---|
| | | |

## Standard Columns
- `id` (uuid v7), `created_at_utc`, `updated_at_utc`, `row_version` (concurrency token)
- Content entities also: `slug`, `status`, `translations` (jsonb), `seo` (jsonb), `published_at_utc`

## Indexing
-
