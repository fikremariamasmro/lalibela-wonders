# Glossary

| Term | Meaning |
|---|---|
| **Tour** | A sellable trip with an itinerary of days, inclusions, exclusions, FAQs and price tiers. Runs `private` (any date, the default), `scheduled` (only on departures) or `both`. |
| **Departure** | A dated instance of a tour with seats, used for festivals and group trips. Private tours are booked on any date instead. |
| **Price tier** | A per-person price for a group-size band (1, 2, 3–4, 5+ travellers). Stored in USD. |
| **Destination** | A place (Lalibela, Gondar, Axum, Lake Tana, Simien, Omo, Danakil…) with attractions; SEO-first pages. |
| **Attraction** | A point of interest within a destination (Bete Giyorgis, Bete Medhane Alem, Fasil Ghebbi…), listed on its destination and on itinerary days; no page of its own. |
| **Festival** | Genna (Ethiopian Christmas, 7 Jan), Timket (Epiphany, 19 Jan, some years 20 Jan), Meskel (27 Sep), Fasika (Easter, moves), Enkutatash (New Year, 11 Sep). Dates are computed from the Ethiopian calendar and correctable per year ([ADR 0015](../architecture/decisions/0015-ethiopian-calendar.md)). |
| **Enquiry** | A message from the contact form, WhatsApp hand-off or tour page asking a question. No price commitment. |
| **Custom trip request** | A trip builder submission: dates, travellers, interests, budget. |
| **Quote** | A priced proposal from staff for an enquiry or custom trip, with a payment link for the deposit. |
| **Booking** | A confirmed reservation. Lifecycle: `Enquiry → Quoted → DepositPaid → Confirmed → Completed / Cancelled`. |
| **Deposit / balance** | The share (20–30%) paid online to secure a booking / the remainder, paid by link before the trip or on arrival. |
| **Payment request** | What a customer owes for a booking or order (deposit, balance, total), computed by the server. Settled by recorded payments: manual today, from a gateway later. |
| **Recorded payment** | A payment staff confirm they received (bank transfer, payment link, cash): amount, method, reference, optional proof. Audited. |
| **Product / variant** | A shop item / a purchasable option of it (size, material) with its own SKU, price, weight and stock. |
| **Artisan** | The maker of a product (cross maker, weaver, icon painter), shown with their story. |
| **Shipping zone** | A group of countries or regions with rates by weight: Lalibela pickup, rest of Ethiopia, gift to family in Ethiopia, international (DHL/EMS). |
| **Export clearance** | The receipt and certificate steps a religious or cultural item needs before dispatch. Every item is "new handmade, not antique". |
| **Story** | A Stories & Media article, optionally with a video embed and transcript. |
| **Guide page** | An answer-first evergreen page ("How many days in Lalibela?") targeting a search question and AI citation. |
| **Outbox** | Messages staged in the same database transaction as a change and dispatched by the worker: notifications, revalidation, IndexNow pings. |
| **Revalidation** | The API telling the Next.js apps that a tag (e.g. `tour:4-day-lalibela`) changed, so the static page is regenerated. |
| **Deployment badge** | The environment label (`TEST`, `DEV`) shown on non-production deployments, which also makes them `noindex`. Absent in production. |
