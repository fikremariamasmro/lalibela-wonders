# Changelog

## Unreleased
- 2026-12-03: Admin built: Shop overview, orders (list, overview, payments through the shared Payments panel, export checklist, pack/ship/deliver, cancel, history), products (details and photos, texts per language, variants and stock with movements, publish), categories, artisans, shipping zones and rates. Staff API answers now carry cover and photo previews. Checked in the browser end to end: a German order paid, cleared, packed, shipped and delivered, with the customer's emails in German.
- 2026-12-03: API built: catalogue (categories, artisans, products with texts per language, variants, atomic stock), shipping zones and rates, checkout with reservation, order emails in en/de/fr, payment through Payments, export checklist, pack/ship/deliver/cancel, reservations job, tracking page. Integration tests for the whole flow, overselling and expiry.
- 2026-12-03: Documented for Phase 2: catalogue with variants and stock, guest checkout, manual payments through
  Payments, shipping zones and rates, export checklist, order tracking, order emails.
