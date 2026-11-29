# Data Model

Tables live in the Postgres schema `notifications`, with snake_case names.

## Tables

| Table | Purpose | Key Constraints |
|---|---|---|
| `deliveries` | One message on one channel | PK `id`; `request_id`; `event`; `channel`; `user_id` nullable; `address` (email, push endpoint id or user id); `locale`; `subject`; `text_body`; `html_body`; `link`; `status` (`pending`, `sent`, `failed`, `skipped`); `attempts`; `next_attempt_at_utc` (concurrency token); `last_result`; `sender`; `correlation_id`; `created_at_utc`; `sent_at_utc`; `sensitive`; unique (`request_id`, `channel`, `address`) |
| `inbox_items` | In-app notifications | PK `id`; `user_id`; `request_id` unique with `user_id`; `event`; `title`; `body`; `link`; `created_at_utc`; `read_at_utc` |
| `preferences` | A user's channel choice per event | PK (`user_id`, `event`, `channel`); `enabled` |

## Standard Columns
- `id` uuid v7; timestamps UTC.

## Indexing
- `deliveries(next_attempt_at_utc)` where `status = 'pending'` (the dispatcher's queue).
- `deliveries(created_at_utc)` for the log; `deliveries(user_id)`.
- `inbox_items(user_id, created_at_utc desc)`; `inbox_items(user_id)` where `read_at_utc is null` (unread count).

## Retention
- Deliveries are kept 180 days, inbox items 90 days after being read; the worker deletes older rows.
