# Data Model

Tables live in the Postgres schema `catalog`. Language-neutral columns are plain columns. Each
record's texts are one `translations` jsonb column keyed by locale ([ADR 0005](../../architecture/decisions/0005-i18n.md)).

## Translations column
```json
{
  "en": { "status": "reviewed", "title": "4-Day Lalibela: The Eighth Wonder", "summary": "…", "body": "…",
          "highlights": ["…"], "includes": ["…"], "excludes": ["…"], "seoTitle": "…", "seoDescription": "…" },
  "de": { "status": "draft", "title": "…" }
}
```
- `status` is `missing`, `draft` or `reviewed` (absent = `missing`), on tours, destinations and festivals only; their days, FAQs and attractions are reviewed with them. Field names differ per table, listed below. Absent fields aren't stored.
- `body` is Markdown limited to headings, paragraphs, lists, tables, bold, italic, `code` and links. It is rendered and sanitised on the site; raw HTML is dropped.
- Length limits (checked by the API): title or name 120; meeting point 300; attraction description 2,000; departure note 300; summary 300; body 20,000; each highlight, inclusion or exclusion 200, at most 20 of each; `seoTitle` 70; `seoDescription` 170; day title 120; day description 2,000; FAQ question 200; answer 2,000.
- The slug isn't in this column: it lives in `slugs`, where uniqueness and history are enforced.

## Tables

| Table | Purpose | Key Constraints |
|---|---|---|
| `destinations` | Places | PK `id`. `region` ≤ 60, `latitude`/`longitude` (numeric 9,6), `best_months` (smallint[] of 1–12), `cover_image_id`, `gallery_image_ids` (uuid[]), `featured`, `sort_order`, `status`, `translations` (name, summary, body, highlights, seoTitle, seoDescription), `published_at_utc`, standard columns |
| `attractions` | Sights | PK `id`. FK `destination_id`. `kind` (`church`, `monastery`, `castle`, `archaeological`, `museum`, `park`, `lake`, `mountain`, `market`, `village`, `viewpoint`, `other`), `latitude`, `longitude`, `unesco`, `image_id`, `sort_order`, `translations` (name, description) |
| `tours` | Trips | PK `id`. `code` unique ≤ 20 (`LAL-04`). `mode` (`private`, `scheduled`, `both`), `days` 1–30, `nights` 0–30, `themes` (text[]), `difficulty` (`easy`, `moderate`, `challenging`), `min_travellers` ≥ 1, `max_travellers` ≤ 60, `start_destination_id`, `end_destination_id`, `price_on_request`, `single_supplement_cents`, `deposit_percent` (nullable 10–100), `cover_image_id`, `gallery_image_ids`, `featured`, `sort_order`, `status`, `translations` (title, summary, body, highlights, includes, excludes, meetingPoint, seoTitle, seoDescription), `published_at_utc`, standard columns |
| `tour_destinations` | A tour's places in order | PK `(tour_id, destination_id)`, `position` |
| `tour_festivals` | Festivals a tour is built around | PK `(tour_id, festival_id)` |
| `tour_days` | Itinerary | PK `id`. FK `tour_id` (cascade). Index `(tour_id, day_number)`, unique per tour by the API under the tour's version (a unique index would refuse renumbering days in one save). `overnight_destination_id` (nullable: last day, overnight flight), `meals` (text[] of `breakfast`, `lunch`, `dinner`), `attraction_ids` (uuid[]), `image_id`, `translations` (title, description) |
| `tour_faqs` | Questions | PK `id`. FK `tour_id` (cascade). `position`, `translations` (question, answer) |
| `price_tiers` | Prices by group size | PK `id`. FK `tour_id` (cascade). `min_travellers`, `max_travellers` (null = and up), `price_cents` > 0. Unique `(tour_id, min_travellers)`. |
| `departures` | Dated runs | PK `id`. FK `tour_id`. `start_date` (date), `seats` 1–60, `seats_held` ≥ 0 with check `seats_held <= seats`, `price_cents`, `status` (`open`, `guaranteed`, `closed`, `cancelled`), `cancel_reason` ≤ 300, `festival_id`, `translations` (note), standard columns. Index `(tour_id, start_date)`, `(start_date)` where status ≠ cancelled. |
| `seat_holds` | Who holds a departure's seats (rows arrive with Bookings) | PK `id`. FK `departure_id`. `reference` (booking id) unique per departure, `seats`, `held_at_utc`, `released_at_utc` |
| `festivals` | Celebrations | PK `id`. `code` unique (`timket`), `rule` (`ethiopian`, `easter`), `ethiopian_month` 1–13, `ethiopian_day` 1–30, `easter_offset_days`, `start_offset_days`, `length_days` 1–14, `destination_ids` (uuid[]), `cover_image_id`, `gallery_image_ids`, `sort_order`, `status`, `translations` (name, summary, body, highlights, seoTitle, seoDescription), standard columns |
| `festival_date_overrides` | One year's dates | PK `(festival_id, gregorian_year)`, `start_date`, `end_date`, `note` ≤ 200 |
| `slugs` | Addresses, current and former | PK `id`. `entity_type` (`tour`, `destination`, `festival`), `entity_id`, `locale`, `slug` ≤ 80, `is_current`, `created_at_utc`. Unique `(entity_type, locale, slug)`; unique `(entity_type, entity_id, locale)` where `is_current`. |

Standard columns: `created_at_utc`, `updated_at_utc`, `row_version` (`xmin` concurrency token).
Status columns: `draft`, `published`, `archived`.

## Indexing
- `slugs(entity_type, locale, slug)`: every public page lookup. Former slugs share the index.
- `tours(status, sort_order)`, `destinations(status, sort_order)`, `festivals(status, sort_order)` for public lists.
- GIN on `tours(themes)` for theme filters.
- `departures(start_date)` (not cancelled) for upcoming departures.
- Translations aren't indexed. With tens of tours the public list filters in memory; full-text search comes if the catalogue grows.

## Money
- USD cents in `integer` columns (largest price $21,474,836: enough). The currency is fixed in Phase 1, so there's no column for it. A second stored currency would mean a migration and an ADR.

## Personal data
- None. Departures hold seat counts; who holds them is a booking id, and the booking's details live in Bookings.
