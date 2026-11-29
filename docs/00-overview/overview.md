# Overview

## The business
Lalibela Wonders is a Lalibela-based tour operator led by Dave, a licensed local guide with about
500,000 followers (TikTok @dave_lalibela 265K, Facebook "Lalibela" 210K, Instagram @dave.lalibela
23.3K). Most of that audience is Amharic-speaking, at home or in the diaspora. The v1 website is an
English brochure with no prices, booking, payment or shop, so almost none of the audience converts.

## One brand, one domain, three divisions

| Division | Address | Sells | First customers |
|---|---|---|---|
| Tour & Travel | `lalibelawonderstours.com` (`apps/web`) | City and church tours, multi-day Ethiopia packages, custom trips, festival trips (Genna, Timket, Meskel, Fasika) | International travellers; diaspora visiting home |
| Online Shop | `shop.lalibelawonderstours.com` (`apps/shop`) | Icon paintings, hand and processional crosses, netela/gabi and tibeb textiles, crafts, souvenirs | Diaspora (USA, Europe, Middle East); past guests |
| Stories & Media | `media.lalibelawonderstours.com` (`apps/media`) | Guides, stories, video library, media kit, photo licensing, partnerships | Everyone, as the free entry point to the other two |

Each division is its own app on its own subdomain, like BranaPay's apps: see [ADR 0003](../architecture/decisions/0003-frontend-apps.md) and [ADR 0006](../architecture/decisions/0006-subdomain-apps.md).

## Users

| User | What they need |
|---|---|
| International traveller | Find a trustworthy local guide, see prices, itinerary and dates, pay a deposit, get a confirmation |
| Diaspora traveller or family | Festival trips, custom family trips, Amharic communication |
| Diaspora shopper | Buy a cross, icon or netela in USD/EUR/ETB with tracked international delivery, or delivery to family in Ethiopia |
| Brand, agency, tourism board | See audience figures, book a sponsored series, filming support or licensed footage |
| Dave and staff (admin) | Edit tours, prices, departures, products and stories; answer enquiries; send quotes; see payments and orders; be notified on their phone |

## Main journeys
1. **Book a tour:** search or AI answer → tour page with price, itinerary and dates → choose a date and group size → request the booking → payment instructions for a 20–30% deposit by email → staff record the payment → confirmation by email (and WhatsApp later) → balance instructions before the trip. A payment gateway replaces the manual step later.
2. **Custom trip:** short trip builder (dates, people, interests, budget) → quote from Dave within 24 hours → deposit by the instructions sent with the quote.
3. **Buy a product:** TikTok link in bio → product page in the visitor's currency with a delivery estimate → guest checkout → payment instructions → payment recorded → export paperwork → shipped with tracking.
4. **Partnership:** media kit page → enquiry form → Dave replies.

## Outcomes for the first 12 months
1. 10% of tour enquiries confirmed online with a deposit by month 6 (May 2027).
2. First 100 paid shop orders delivered outside Ethiopia by month 9.
3. Top-3 rank for "Lalibela tour" and "Lalibela guide", and cited by ChatGPT, Gemini and Perplexity for Lalibela questions.

## KPIs

| KPI | Today | Month 6 (May 2027) | Month 12 (Nov 2027) |
|---|---|---|---|
| Google reviews | 1 | 40 | 120 |
| Organic visits / month | not measured | 3,000 | 12,000 |
| Tour enquiries / month | not measured | 60 | 150 |
| Bookings with online deposit | 0 | 6 / month | 20 / month |
| Shop orders | 0 | 30 / month | 100 / month |
| Email list | 0 | 1,500 | 6,000 |

Baselines are set in Phase 0 with GA4 and Search Console. The platform tracks these business
events (see [Observability](../standards/observability.md)): enquiry submitted, quote sent, deposit
paid, booking confirmed, add to cart, checkout started, order paid, order shipped, order delivered.

## Related
- [Glossary](glossary.md) · [Technology stack](tech-stack.md) · [Current site audit](current-site-audit.md)
- [Implementation plan](../implementation-plan.md)
