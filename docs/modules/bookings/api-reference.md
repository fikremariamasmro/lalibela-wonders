# API Reference

Base path `/api/v1/bookings` (staff) and `/api/v1/public/bookings` (the tours site). Envelopes, errors and paging as in
the [API standard](../../standards/api-standard.md).

## Public

| Method | Path | Purpose |
|---|---|---|
| POST | `/public/bookings/enquiries` | `{ name, email, phone?, country?, locale, tourSlug?, startDate?, flexibleDates, adults, children, message?, interests?, consent, website, source?, destinations?, days?, budget?, comfort? }` (`source: "builder"` for the trip builder; `website` must stay empty). At most 5 per hour per email address (409), plus the per-IP public write limit. 201 `{ reference }`. |

## Staff

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/bookings?status=&search=&page=&pageSize=&sort=` | `bookings.view` | Bookings with numbered pages and `total`; `status=open` lists enquiries and quotes |
| GET | `/bookings/summary` | `bookings.view` | Counts per status, new enquiries today, departures in the next 30 days |
| POST | `/bookings` | `bookings.manage` | Add an enquiry by hand (WhatsApp, phone): the public fields, `source: staff` |
| GET | `/bookings/{id}` | `bookings.view` | One booking: details, quotes, travellers, history, payments summary |
| PUT | `/bookings/{id}` | `bookings.manage` | Change contact details, dates, party size, message, assignee, with `version` |
| GET | `/bookings/{id}/quote-draft?tourId=&adults=&children=` | `bookings.view` | A first quote from the tour's prices: lines, total, deposit % |
| POST | `/bookings/{id}/quotes` | `bookings.quote` | Send a quote: `{ version, startDate, endDate, adults, children, lines: [{ description, quantity, unitCents }], depositPercent, validUntil, note? }` |
| POST | `/bookings/{id}/confirm` | `bookings.manage` | `deposit_paid` → `confirmed`, emails the traveller |
| POST | `/bookings/{id}/cancel` | `bookings.manage` | `{ version, reason }` |
| POST | `/bookings/{id}/decline` | `bookings.manage` | `{ version, reason }` |
| POST | `/bookings/{id}/complete` | `bookings.manage` | after the end date |
| PUT | `/bookings/{id}/travellers` | `bookings.manage` | Replace the travellers: `{ version, travellers: [...] }` |

## Reviews

| Method | Path | Permission | What |
|---|---|---|---|
| GET | `/public/bookings/reviews?tour={slug}&locale=&limit=` | public | Published reviews (newest first) with `{ count, average }` |
| GET | `/public/bookings/reviews/link/{token}` | public | The trip a review link is for, or 404 / 410 (used or expired) |
| POST | `/public/bookings/reviews` | public, rate limited | `{ token, rating, title?, text, displayName, country?, consent }` → pending |
| GET | `/bookings/reviews?status=&search=&page=&pageSize=` | `bookings.view` | Reviews for moderation |
| POST | `/bookings/reviews` | `bookings.manage` | Add one from elsewhere: `{ tourId?, rating, title?, text, displayName, country?, locale, sourceNote }` |
| PUT | `/bookings/reviews/{id}` | `bookings.manage` | `{ version, status, displayName, title?, text }` (publish, hide, correct a typo) |

The staff list also takes `from` and `to` (dates, at most 62 days apart): trips overlapping that range, up to 300, for the calendar.
