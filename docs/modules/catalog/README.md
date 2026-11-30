# Catalog

## Purpose
Describes what Lalibela Wonders sells as travel: destinations and their attractions, tours with
day-by-day itineraries and prices, dated departures for festivals and group trips, and the
festivals themselves. It is the source for the tours site (`apps/web`), its search and AI
answers, and the prices that Bookings quotes from.

## Scope
In scope (Phase 1.2):
- **Destinations** with attractions (geo, kind), best months to visit, images
- **Tours**: duration, how they run (private on any date, scheduled departures, or both), themes, difficulty, destinations in order, festivals, itinerary days, highlights, inclusions and exclusions, FAQs, images
- **Prices**: per-person tiers by group size in USD; "price on request" when a tour has none
- **Departures**: dated runs with seats, their own price, and a status
- **Festivals**: Genna, Timket, Meskel, Fasika, Enkutatash and others, with dates worked out from the Ethiopian calendar ([ADR 0015](../../architecture/decisions/0015-ethiopian-calendar.md)) and correctable per year
- Translations per locale with a review status, translated slugs with history (301s), SEO fields, draft → published → archived
- The public read API the tours site renders from, and the change messages that refresh its pages
- Seeding from v1's `src/content/{en,de,fr}` (10 tours, 6 destinations)

Out of scope:
- Enquiries, quotes, bookings and holding seats for them (Bookings, Phase 1.4; the seat contract is defined here, see [domain model](domain-model.md#cross-module-relationships))
- Money received (Payments), guide pages and v1 URL redirects (Content), images themselves (Media)
- Showing prices in EUR, GBP or ETB (the tours site, Phase 1.3, from the daily FX rate)
- Reviews and ratings (a later module; v1's three sample testimonials aren't imported, because review markup is only for reviews collected on our site)
- Seasonal prices, child prices, add-ons, availability calendars for private tours: later, when Dave asks for them

## Ownership
- Module code: `catalog`
- API project: `api/src/LalibelaWonders.Modules.Catalog`
- Admin feature: `apps/admin/src/app/[locale]/(app)/catalog`
- Public surface: `apps/web` tours, destinations, festivals (Phase 1.3)
- Postgres schema: `catalog`
- Owner: tech lead; content owner Dave
- Status: built (Phase 1.2): module, migration `AddCatalog`, public read API, tests, admin screens (`/catalog/tours`, `/destinations`, `/festivals`, `/departures`). v1 seeding comes with the Content module.

## Module Rules
- References only `LalibelaWonders.Shared`. Images by id through `IMediaLookup`; Ethiopian dates through Shared `EthiopianCalendar`.
- The language-neutral structure (days, prices, departures, links) and each locale's text are saved separately, so a translator never overwrites the structure and an editor never overwrites a translation.
- Prices and departures have their own permissions, because they are promises about money.
- Every change audits; every change visible on a public page stages `catalog.changed` for revalidation.

## Documents
- [Domain Model](domain-model.md)
- [Data Model](data-model.md)
- [API Reference](api-reference.md)
- [Permissions](permissions.md)
- [Workflows](workflows.md)
- [Changelog](changelog.md)
