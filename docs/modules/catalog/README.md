# Catalog

## Purpose
Describes what Lalibela Wonders sells as travel: destinations and their attractions, tours with
day-by-day itineraries and prices, scheduled departures, and festivals. Powers the tours site
(`apps/web`) and its SEO.

## Scope
In scope:
- Destinations, attractions (with geo), tours, itinerary days, inclusions/exclusions, price tiers by group size, departures (date, seats), FAQs, festivals (dates from `packages/ethiopian-calendar`)
- Translations, slugs with history, SEO fields, publish/draft, revalidation on change
- Related links: tour ↔ destinations ↔ festivals

Out of scope:
- Enquiries and bookings (Bookings), stories and guide pages (Content), images (Media)

## Ownership
- Module code: `catalog` · API: `api/src/LalibelaWonders.Modules.Catalog` · Admin: `apps/admin/src/features/catalog` · Public: `apps/web/src/features/{tours,destinations,festivals}` · Schema: `catalog`
- Phase: 1.2 · Status: planned

## Key entities
Destination, Attraction, Tour, TourDay, TourInclusion, PriceTier, Departure, TourFaq, Festival, FestivalOccurrence, SlugHistory.

## Rules (initial)
- Prices stored in USD minor units; a tour without price tiers is enquiry-only ("Price on request").
- A departure's free seats can't go below zero; seats are held by Bookings through a Shared contract.
