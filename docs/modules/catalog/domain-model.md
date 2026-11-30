# Domain Model

## Entities

| Entity | Purpose | Notes |
|---|---|---|
| `Destination` | A place people travel to: Lalibela, Gondar, Axum, Simien Mountains, Omo Valley, Danakil, Addis Ababa… | Region, geo point, best months, cover and gallery images, sort order, featured. Own page. |
| `Attraction` | A sight within a destination: Bete Giyorgis, Fasil Ghebbi, the stelae field… | Kind, geo point, UNESCO flag, image. Listed on its destination and on itinerary days; no page of its own. |
| `Tour` | A sellable trip | Code, duration (days, nights), how it runs, themes, difficulty, group size limits, start and end places, destinations in order, festivals, cover and gallery, deposit override. Own page. |
| `TourDay` | One day of the itinerary | Day number, overnight place, meals, attractions visited, optional image; title and description per locale |
| `TourFaq` | A question and answer on the tour page | Position; question and answer per locale |
| `PriceTier` | Per-person price for a group-size band | Min and max travellers (max empty = and up), price in USD cents |
| `Departure` | A dated run of a tour with seats | Start date (end follows from the duration), seats, seats held, price per person, status, optional festival, note per locale |
| `Festival` | A celebration trips are built around | Date rule, length in days, destinations where it is celebrated, images. Own page. |
| `FestivalDateOverride` | A correction of one year's dates | When the church, or Dave, announces a date the rule doesn't give |
| `Slug` | A record's address in one locale, current or former | Former slugs answer with a 301 to the current one |

## How a tour runs (`mode`)
- `private`: Dave's main product. Booked for any date, priced by the tour's tiers for the group's size. No departures.
- `scheduled`: runs only on its departures (festival trips, small-group trips). The departure's price applies.
- `both`: either, for example a Timket trip that also runs privately at other times.

## Translations
- Every text field (names, titles, summaries, bodies, highlights, inclusions, exclusions, SEO title and description, day and FAQ texts) is stored per locale. The locale's **slug** comes with it.
- Each record has a **status per locale** ([ADR 0005](../../architecture/decisions/0005-i18n.md), revision 2026-11-30):
  - `missing`: nothing written yet
  - `draft`: being written, or a machine draft
  - `reviewed`: checked by a person
- A locale shows on the site only when `reviewed`. English must be reviewed before a record can be published. German and French appear when they're reviewed, and until then the English page doesn't claim them in `hreflang`.
- Reviewing a locale requires its title (or name), summary and slug, and texts for every itinerary day and every FAQ in that locale (for a destination, a name for every attraction). A structural change that adds a day, a FAQ or an attraction moves every reviewed locale back to `draft`, so no German or French page shows an untranslated day: those pages fall back to English. English is the fallback, so a published record stays on the site while its English is back in draft; the new day shows only its number until it is written and English is reviewed again.
- A locale's slug is suggested from its title the first time it is saved, if none is given.

## Vocabulary
Fixed keys, translated by the site: themes `history`, `culture`, `faith`, `festivals`, `trekking`, `nature`, `wildlife`, `photography`, `adventure`, `people`; difficulty `easy`, `moderate`, `challenging`; meals `breakfast`, `lunch`, `dinner`. Tour codes are suggested as `LW-01`, `LW-02`… and can be changed (2–20 capital letters, digits, hyphens). Festival codes default to the English name's slug.

## Business Rules
### Publishing
- Status: `draft` → `published` → `archived`; archived can be restored to draft. Only `published` records with a `reviewed` locale are public.
- A **tour** can be published when:
  - English is reviewed, and it has a cover image whose English alt text exists (`IMediaLookup.hasAlt`)
  - it has at least one published destination
  - it has as many itinerary days as its duration
  - a `private` or `both` tour has price tiers or is marked price on request, and a `scheduled` tour has at least one future open departure
- A **destination** needs reviewed English, a cover image with alt text, and a geo point. A **festival** needs reviewed English and a cover image with alt text.
- A published record can't link to an unpublished one on the site: unpublished links are left out of public responses. Archiving a destination that published tours use is refused until those tours stop using it.
- **Archived** pages answer 301 to the closest live page: a tour to its first destination, a destination to the destinations list, a festival to the festivals list. They aren't 404, so links and rankings carry over.

### Slugs
- Lower case `a-z`, `0-9` and hyphens, at most 80 characters, unique per record type and locale. Suggested from the title with accents folded (`é`→`e`, `ä`→`ae`, `ß`→`ss`). Words the site uses for its own pages are refused (`new`, `edit`, `search`, `all`).
- Changing a published slug keeps the old one as a former slug, so the old address answers 301. A former slug can't be taken by another record of the same type.

### Prices
- USD only, stored as whole cents. Display in other currencies is the tours site's job (Phase 1.3).
- Tiers, if any, cover every group size from 1 up, without gaps or overlaps. The last tier is open-ended. Default bands when a tour first gets prices: 1, 2, 3–4, 5+.
- The price per person must not go up as the group grows.
- "From" price on lists: the cheapest tier per person, with its group size ("from $1,150 per person for 5 or more").
- `priceOnRequest`: no tiers, and the page shows "Ask for a price". The enquiry form takes over.
- Single supplement (optional, USD cents per traveller in a single room).
- Deposit: the tour's own percentage, or else the site default (Bookings setting, 30%). Between 10 and 100.
- Bookings copies prices into the quote when it is made; later changes never alter a quote or a booking.

### Departures
- Start date in the future when created; end date = start + duration − 1. Seats 1–60.
- Status:
  - `open`: bookable
  - `guaranteed`: will run whatever the numbers, shown as such
  - `closed`: no more bookings, shown as full
  - `cancelled`: hidden, with a reason; it can't be cancelled while seats are held
- Full is worked out (`seats held = seats`), not stored.
- Free seats never go below zero. Seats are held and released only through `IDepartureSeats` (Bookings, Phase 1.4), each hold identified by the booking. Holding the same booking twice changes nothing.
- Lowering a departure's seats below those held is refused. A price change applies to new quotes only.
- A departure linked to a festival must overlap that year's festival dates.

### Festivals
- Date rules ([ADR 0015](../../architecture/decisions/0015-ethiopian-calendar.md)):
  - `ethiopian` (month and day in the Ethiopian calendar): Meskel is Meskerem 17, Timket is Tir 11, Enkutatash is Meskerem 1, Genna is Tahsas 29
  - `easter` (days from Orthodox Easter): Fasika 0, Hosanna −7, Siklet (Good Friday) −2
- Each festival has a length in days (Timket: 3, from Ketera, the eve, to Saint Michael's day) and an offset of its first day from the rule's date (Timket: −1).
- The API lists the next three years' dates. An override for a year replaces the computed dates, for a year when the church observes a festival on a date the rule doesn't give (Genna and Timket can move a day around Ethiopian leap years).

### Destinations and attractions
- Best months are a set of months, shown in words per locale ("October to March"), and used by the trip builder and tour filters.
- An attraction belongs to one destination. A tour day lists attractions from any of the tour's destinations.

## Invariants
- A tour's day numbers run 1..duration without gaps. Nights are days − 1 or days (overnight flights).
- At most one current slug per record and locale.
- `seats held` ≤ `seats` on every departure, enforced by a check constraint and a concurrency token.

## Cross-Module Relationships

| Module | Relationship | Integration Method |
|---|---|---|
| Media | Cover and gallery images; alt text checked before publishing; images shown on public pages | Shared `IMediaLookup` |
| Bookings (1.4) | Quotes copy a tour's prices or a departure's price; bookings hold and release departure seats | Shared `ICatalogPricing` and `IDepartureSeats`, implemented by Catalog when Bookings lands |
| Content | Guide pages link to tours, destinations and festivals; v1 URLs redirect to tours and destinations | Content stores the target's type and id; resolves addresses through Shared `ICatalogLinks` |
| Tours site (`apps/web`) | Renders every Catalog page; revalidated on change | Public API; outbox `catalog.changed` with cache tags |
| Audit | Every change, with before and after for prices and seats | `db.Audit(...)` |
