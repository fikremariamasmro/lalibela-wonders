# Domain Model

## Entities
| Entity | Meaning | Main fields |
|---|---|---|
| `Category` | A shelf of the shop (Crosses, Icons, Textiles, Gifts) | Translations (name, summary), slug per language, cover image, sort order, status |
| `Artisan` | Who makes the pieces | Name, place (a Catalog destination, optional), photo, translations (story) |
| `Product` | A piece or a line of pieces | Code, category, artisan, materials, origin place, weight, price from its variants, translations (title, summary, body, care), slug per language, cover and gallery, featured, status `draft`/`published`/`archived` |
| `Variant` | What is actually bought | SKU, option (e.g. "Small · silver-plated", translated), price (USD cents), weight (g), stock on hand, reserved, active |
| `StockMovement` | Why stock changed | Variant, change (+/−), reason `received`, `reserved`, `released`, `sold`, `adjusted`, order, note, by |
| `ShippingZone` | Where we send | Name, countries (ISO codes), active |
| `ShippingRate` | What sending costs | Zone, method `standard` (EMS/post) or `express` (DHL), up to weight (g), price (USD cents), days min–max |
| `Order` | A customer's purchase | Reference `LWS-YYMM-NNNN`, status, customer (name, email, phone, language), shipping address, method, items, subtotal, shipping, total, paid, reservation end, export checklist, carrier and tracking, tracking token (hash) |
| `OrderLine` | One variant in an order | Snapshot of product title, option and SKU; unit price, quantity, weight |

## Status
```
placed ──(paid in full)──► paid ──(checklist done)──► cleared ──► packed ──► shipped ──► delivered
   │                         │
   └──(72 h unpaid / staff)──┴──(staff, with reason)──► cancelled
```
- `placed`: stock reserved, payment instructions emailed. Reservation ends 72 h later (setting `Shop:ReservationHours`).
- `paid`: Payments says the order total is covered; reserved stock becomes sold.
- `cleared`: the export checklist is complete (see below).
- `packed` / `shipped` (carrier and tracking number required) / `delivered`.
- `cancelled`: reserved stock goes back; anything paid is refunded through Payments.

## Business Rules
- Checkout: 1–20 lines, quantity 1–10 each, only published products' active variants with enough free stock
  (on hand − reserved); the shipping country must be in an active zone, the method must have a rate for the parcel's
  weight (lines' weights + 300 g packing).
- Prices are USD cents; the visitor's currency is shown as a guide (display rates, Payments). Payment is in USD.
- Five orders per email per hour; the per-IP public write limit and Turnstile apply.
- Export checklist, all required before `cleared`: item is new handmade work and not antique-looking; itemised receipt
  printed and enclosed; customs declaration (CN22/CN23 or DHL invoice) completed with the HS code; photos of the packed
  items taken.
- A product is published when English is reviewed, it has a cover with alt text, a category and at least one active
  variant with a price.

## Invariants
- `reserved ≤ on hand` for every variant; every change is a `StockMovement`.
- An order's lines and amounts never change after it is placed; corrections are a cancellation and a new order.
- The tracking page is reached only through the token in the customer's emails (only its hash is stored).

## Cross-Module Relationships
| Module | Use |
|---|---|
| Payments | `IPaymentLedger.ReplaceRequestsAsync("order", …)` with one `full` request; listens to `payments.payment_recorded.{owner}` |
| Catalog | Artisans and products name their place (destinations) through `ICatalogLookup` |
| Media | Product, category and artisan images (scope `shop`) |
| Content | The shop's pages and site settings (site `shop`) |
| Notifications | Order emails to customers; new and paid orders to staff |
