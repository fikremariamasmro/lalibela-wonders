# Data Model

Tables live in the Postgres schema `bookings`. Amounts are integers in USD cents.

| Table | Purpose | Key Constraints |
|---|---|---|
| `bookings` | One request from enquiry to completed trip | PK `id`. `reference` unique (`LW-YYMM-NNNN`). `status`. `source` (`web_tour`, `web_contact`, `staff`). `tour_id`, `tour_code`, `tour_title` (snapshot). `name` ≤ 120, `email` ≤ 254, `phone` ≤ 20, `country` (ISO alpha-2), `locale` (`en`, `de`, `fr`). `start_date`, `end_date` (from the quote), `flexible_dates`, `adults` 1–30, `children` 0–20, `message` ≤ 2,000, `interests` (text[]). `assigned_to` (staff user id). `total_cents`, `deposit_cents` (from the current quote), `paid_cents` (from Payments). `cancel_reason` ≤ 300. `consent_at_utc`, standard columns. Index `(status, created_at_utc)`, `(start_date)`. |
| `quotes` | Offers | PK `id`. FK `booking_id` (cascade). `number` (1, 2, … per booking), `start_date`, `end_date`, `adults`, `children`, `total_cents`, `deposit_percent`, `deposit_cents`, `valid_until`, `note` ≤ 2,000 (to the traveller), `sent_at_utc`, `sent_by`, `created_at_utc`. Unique `(booking_id, number)`. |
| `quote_lines` | Priced lines | PK `id`. FK `quote_id` (cascade). `position`, `description` ≤ 200, `quantity` 1–100, `unit_cents`, `total_cents` |
| `travellers` | People on the trip | PK `id`. FK `booking_id` (cascade). `name` ≤ 120, `nationality` (ISO alpha-2), `birth_date`, `dietary` ≤ 200, `notes` ≤ 500 |
| `status_changes` | History | PK `id`. FK `booking_id` (cascade). `from_status`, `to_status`, `reason` ≤ 300, `by` (user id, null for the traveller or the system), `at_utc` |
| `reference_counters` | Numbering | PK `month` (`2612`), `last` |

Standard columns: `created_at_utc`, `updated_at_utc`, `row_version` (`xmin`).

## Personal data
Names, emails, phones, nationality, dates of birth and dietary needs are personal data. They are shown only to staff
with `bookings.view`, never logged, kept 3 years after the trip (accounting), then anonymised by the worker
(Phase 1.5).
