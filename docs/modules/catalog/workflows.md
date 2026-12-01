# Workflows

## Write a new tour
1. An editor chooses **New tour** and types the English title. The API creates a draft with a suggested code and slug.
2. **Structure** tab: mode, days and nights, themes, difficulty, group limits, destinations in order, festivals, start and end, cover and gallery from the Media library, then the itinerary. Adding days creates numbered day rows; each gets its overnight place, meals and the attractions visited. FAQs are added and ordered here. Save (audit `catalog.tour.structure_changed`).
3. **English** tab: title, slug, summary, body, highlights, inclusions, exclusions, meeting point, a text for every day and FAQ, SEO title and description. Counters show the SEO lengths, and a preview shows how the page looks in search results. Mark **reviewed** when it's checked (audit `catalog.tour.translation_changed`).
4. **Prices** tab (bookings manager or Dave): tiers by group size starting from the default bands, or "price on request", then the single supplement and deposit (audit `catalog.tour.prices_changed`, with before and after).
5. **Publish**: the checklist shows anything missing. Once ready, the tour goes live (audit `catalog.tour.published`; outbox `catalog.changed`).

## Translate
1. A translator opens the **Deutsch** or **Français** tab. The English text is shown beside each field.
2. They write the texts and slug, save as `draft` as often as they like, and mark `reviewed` when done. The API checks that every field, day and FAQ is translated.
3. Reviewed locales go live on the next revalidation. `hreflang` starts listing them.
4. If the structure later gains a day or a FAQ, reviewed locales return to `draft`, and the tour list shows "Translation needs updating" for them. The page stays published, showing the language as it was until the translation is reviewed again.

## Change a slug
1. The editor changes a published slug in a locale. The old slug is kept as former.
2. The site answers the old address with 301 to the new one. The sitemap lists only the new one. Audit `catalog.slug.changed`. A never-published record's slug just changes; nothing redirects yet. The record can take a former slug back, which another record can't.

## Add departures
1. For a scheduled tour (a Timket trip, say), a bookings manager adds a departure: the date (the form offers the festival's dates for that year), seats and price. Status is `open`.
2. As bookings arrive (Phase 1.4), seats are held. When a departure will run regardless, they mark it `guaranteed`. When bookings stop, `closed`.
3. Cancelling needs a reason and no held seats. Bookings are moved or refunded first. Audit `catalog.departure.*` with before and after.

## Festival dates
1. Every festival's dates for the next three years are worked out from its rule ([ADR 0015](../../architecture/decisions/0015-ethiopian-calendar.md)).
2. When the church announces a different date for a year, an editor sets that year's override (audit `catalog.festival.date_overridden`). Pages and departure forms use it from then on.

## Archive
1. Archiving a tour takes it off the site and answers its address with 301 to its first destination. Its departures stay, for existing bookings.
2. Restoring returns it to draft. Audit `catalog.*.archived` / `restored`.

## Revalidation
Every change that a public page shows (publish, unpublish, archive, a reviewed translation, structure,
prices, departures) stages `catalog.changed` with the record's type, id and cache tags
(`tour:<id>`, `tours`, `destination:<id>`, `festival:<id>`, `departures`, `sitemap`). The worker asks
each public app to revalidate those tags ([Revalidation](../../standards/revalidation.md)). A record that was
never published (archiving a draft) stages nothing: no page shows it.

## Seeding from v1
`SEED_MODE=Demo` and the one-time production import read v1's `src/content/{en,de,fr}`:
- **Destinations** (6): `lalibela`, `gonder` (shown as Gondar), `axum`, `simien-mountains`, `omo-valley`, `afar-region` (Danakil and the Afar). Their `bestTime` text becomes best months.
- **Destinations v1 tours point at but never defined**, created as drafts: `addis-ababa`, `arba-minch`. v1's `gondar`, `aksum` and `danakil-depression` map to `gonder`, `axum` and `afar-region`.
- **Tours** (10): title, description (summary), highlights and itinerary days in all three languages. Duration comes from `"4 Days"`, and the destination from the mapping. Mode `private`, price on request, status `draft`. Prices, inclusions, exclusions, FAQs and SEO texts are new, so Dave fills them before publishing.
- **Translations:** English is imported as `reviewed`. German and French are imported as `draft`, because they were never checked by a native speaker, and become `reviewed` once someone has.
- **Images:** v1 image paths map to Media assets through the import manifest (`scripts/import-resources`).
- **Festivals** (4, new, v1 had none): Genna (29 Tahsas, eve + day), Timket (11 Tir, eve to Saint Michael's day, 3 days), Meskel (17 Meskerem, Demera eve + day) and Fasika (Orthodox Easter, vigil + day), from `scripts/import-catalog/festivals.mjs`. Covers and galleries come from the `Christmas-Celebration` and `Epiphany` photo folders; Meskel and Fasika stay drafts until they have photos.
- **Redirects:** v1's `/tours/<slug>` and `/destinations/<slug>` become Content redirects to `/en/…` (Content module).
- **Festivals** are new: Genna, Timket, Meskel, Fasika and Enkutatash, as drafts, with their rules.

## Notifications raised

| Event code | Audience | Channels |
|---|---|---|
| `catalog.departure_filling` | Staff with `catalog.departures.manage` | in-app, email: a departure reached 80% of its seats (Phase 1.4, with seat holds) |

## Acceptance Criteria
- A tour can't be published with fewer days than its duration, without a cover with English alt text, without a published destination, or without prices or price on request. The API lists each missing item.
- A translation can't be marked reviewed while a day or FAQ lacks text in that locale; adding a day moves reviewed locales back to draft.
- An old slug answers 301 to the current one; an archived tour answers 301 to its destination; a draft answers 404.
- Tiers with a gap, an overlap, or a higher price for a bigger group are refused.
- A departure can't drop below its held seats, start in the past, or be cancelled with seats held.
- Festival dates match the shared test vectors for the next ten years, and an override replaces a year's dates.
- Editors can't change prices or departures; bookings managers can't change texts or publish (403, tested).
- Public responses contain no drafts, unpublished links, held-seat details or internal codes.
- Every command writes its audit row; every public-facing change stages `catalog.changed`.

## Seeding from v1
`scripts/import-catalog` (once per environment, after `import-resources`, re-runnable; an Admin signs in):
1. Writes English alt text on v1's cover photos that have none (text written from looking at each photo, listed in `lib.mjs` for Dave to read through).
2. Creates v1's six destinations: name, summary, highlights, best months (from "October to March"), region and map point (facts v1 didn't hold, in `lib.mjs`), cover and gallery from v1's photos. English reviewed and published; German and French as drafts.
3. Creates v1's ten tours as private tours, **price on request** (v1 had no prices): days and nights from the duration, themes and difficulty from what the tour is (to adjust), its destination (v1's `gondar`, `aksum`, `danakil-depression` are Gonder, Axum, Afar & Danakil), cover and gallery, the itinerary days v1 described. English reviewed, German and French drafts.
4. Publishes a tour only when every day of its duration is described and it has a cover and a destination; the others stay drafts and the run says what each lacks. On 2026-12-01: two published (4-Day Lalibela, 3-Day Simien trek), eight drafts (incomplete itineraries; Arba Minch and Addis Ababa without a destination page; Addis Ababa's v1 photo is too small to use).
5. A record whose English address already exists is left alone. Run `import-content` afterwards to point v1's addresses at the published records.
