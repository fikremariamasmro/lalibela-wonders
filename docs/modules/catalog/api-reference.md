# API Reference

All endpoints follow [API Standards](../../api/api-standards.md).

## Route Groups
- Staff (permission-checked): `/api/v1/catalog`
- Public (anonymous, read-only, published content only): `/api/v1/public/catalog`

## Staff endpoints
Each record type is edited in three separately-saved parts, each carrying the record's `version`:
its structure, one locale's texts, and its status. Prices and departures have their own routes.

| Method | Route | Permission | Purpose |
|---|---|---|---|
| GET | `/destinations`, `/tours`, `/festivals` | `catalog.view` | Lists with status, each locale's translation status, cover preview; filters `status` (default: everything but archived), `search` (any locale's title or name, and codes) |
| GET | `/destinations/{id}`, `/tours/{id}`, `/festivals/{id}` | `catalog.view` | Everything about one record, every locale, current and former slugs, publish problems |
| POST | `/destinations`, `/tours`, `/festivals` | `catalog.edit` | Create a draft from an English name or title (slug suggested) |
| PUT | `/{type}/{id}` | `catalog.edit` | The language-neutral structure. For a tour: mode, days, nights, themes, difficulty, group limits, places, destinations in order, festivals, images, featured, sort order, itinerary days (id, number, overnight, meals, attractions, image) and FAQs (id, position). Rows sent without an id are new; rows left out are removed. For a destination: region, geo, best months, images, attractions (same id rule; one visited on a tour day can't be removed, 409). For a festival: code, rule, offset, length, places, images. The deposit is set with the prices, not here. |
| PUT | `/{type}/{id}/translations/{locale}` | `catalog.edit` | One locale's texts and slug, including day and FAQ texts keyed by their ids, and the locale's status |
| POST | `/{type}/{id}/publish` · `/unpublish` · `/archive` · `/restore` | `catalog.publish` | Status changes. Publish answers 400 with the list of problems when it isn't ready. |
| GET | `/{type}/{id}/preview/{locale}` | `catalog.view` | The record as the public API would return it, drafts included, for the admin's SEO and page preview |
| PUT | `/tours/{id}/prices` | `catalog.prices.manage` | Tiers, price on request, single supplement, deposit percent, with `version` |
| GET | `/departures` | `catalog.view` | Upcoming departures across tours; filters `tourId`, `from`, `to`, `status` |
| POST | `/tours/{id}/departures` | `catalog.departures.manage` | Add a departure: date, seats, price, festival, status |
| PUT | `/departures/{id}` | `catalog.departures.manage` | Change seats, price, status, note (cancel with a reason) |
| GET | `/festivals/{id}/dates` | `catalog.view` | The next three years' computed dates and any overrides |
| PUT | `/festivals/{id}/dates/{year}` · DELETE | `catalog.edit` | Set or remove one year's override |
| GET | `/slugs/suggest?type=&locale=&text=&id=` | `catalog.edit` | A free slug for a title (`id`: the record's own addresses don't count as taken) |

### Publish problems
A record's detail lists what is missing under `publish`, so the admin can show a checklist:
```json
{ "ready": false, "problems": [
  { "code": "missing_days", "message": "The tour is 4 days long but has 3 itinerary days." },
  { "code": "cover_alt", "message": "The cover image has no English alt text." } ] }
```
A refused publish is the standard 400 with the same problems in `errors`, keyed by code:
`{ "errors": { "missing_days": ["The tour is 4 days long…"] } }`.
Codes: `english_not_reviewed`, `no_cover`, `cover_missing`, `cover_alt`, `no_destination`, `missing_days`,
`no_prices`, `no_departures` (tours), `no_location` (destinations).

## Public endpoints
Anonymous, `GET` only, rate limited per client IP by the `public-read` policy (300 a minute, `RateLimits:PublicReadPerMinute`), answered with `Cache-Control: public, max-age=60` (the
Next.js cache in front of them is refreshed by revalidation). Each takes `locale`. A locale that
isn't reviewed falls back to English, and the response says which locale it is in.

| Route | Purpose |
|---|---|
| `/tours?locale=&destination=&theme=&festival=&days=&maxPrice=&month=` | Published tours: card data (title, summary, days, from-price, cover, themes, destinations, next bookable departure) and the filter facets. `destination` and `festival` are slugs; `days` is `4` or `4-7`; `maxPrice` is whole US dollars per person (tours on request are left out); `month` (1–12) matches a destination's best months or a departure that month. |
| `/tours/{slug}?locale=` | One tour: everything on the page, including days with attractions, prices, upcoming departures, FAQs, images (`MediaImage`), linked destinations and festivals, `alternates` (slug per reviewed locale). A former slug, or another locale's slug, answers `{ "moved": { "type": "tour", "slug": "<current>", "locale": "de" } }`; an archived record answers `moved` to its closest live page (`slug: null` is the type's list page). A draft or unknown slug is 404. |
| `/destinations?locale=` · `/destinations/{slug}?locale=` | Destinations, and one with its attractions and its published tours |
| `/festivals?locale=` · `/festivals/{slug}?locale=` | Festivals with their next dates, and one with its tours and departures |
| `/departures?locale=&from=&to=` | Upcoming open and guaranteed departures with free seats |
| `/sitemap?locale=` | Every published record's slug, `updatedAtUtc` and image ids, for the sitemaps |

### Why these are public
The tours site renders them on the server and caches the pages. Search engines and AI assistants
read the pages, never this API directly. The routes expose only what the published page already
shows, and never seat holds, internal codes, deposit settings or drafts.

## Validation
- Structure: every id must exist (destinations and festivals not archived, attractions in the tour's destinations, images in Media). Day numbers run 1..days. Lists are capped: 30 days, 40 FAQs, 20 destinations, 30 gallery images.
- Translations: the locale must be a launch locale; lengths as in the [data model](data-model.md#translations-column). Setting `reviewed` checks completeness, and answers 400 listing what is missing.
- Prices: tiers contiguous from 1 and open-ended; price per person never rises with group size; cents > 0; deposit 10–100.
- Departures: start date in the future; seats 1–60 and ≥ held; status transitions as in the [domain model](domain-model.md#departures); cancelling with held seats answers 409.
- Every PUT needs the current `version`; a stale one answers 409. Archived records can't be changed (409) until restored.
- Departures: a tour that is `private` has none (409). Notes are per launch locale, 300 characters. Cancelled departures can't be changed.
