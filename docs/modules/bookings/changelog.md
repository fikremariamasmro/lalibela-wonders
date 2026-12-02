# Changelog

## Unreleased
- 2026-12-02: Calendar view for Enquiries and Bookings (list stays the default); the list API filters by date range and rows carry the end date.
- 2026-12-02: Reviews: personal link in the review email, review page in en/de/fr, Tours & Travel › Reviews to publish, hide or add from elsewhere, published reviews on tour pages and the home page; v1 testimonials imported as "to read" for Dave to check.
- 2026-12-01: Trip builder: `/plan` on the tours site (where, when, style, you) in en/de/fr; enquiries keep places, days, budget and comfort (source `web_builder`).
- 2026-12-01: Admin: Enquiries and Bookings tabs (server-paged), booking page (overview, quote builder from tour prices, payments, travellers, history, next-step actions), overview figures. Website: enquiry form on tour pages and Contact in en/de/fr, field errors in the visitor's language. German dates written "11. März 2027".
- 2026-12-01: API built: public enquiry form, staff enquiries, quotes from tour prices, confirm/cancel/decline/complete, travellers, hourly reminders job; deposit received moves a booking on through `payments.payment_recorded`. Integration tests for the whole flow.
- 2026-12-01: Documented for Phase 1.4: one record from enquiry to completed trip, quotes, travellers, history, reminders.
