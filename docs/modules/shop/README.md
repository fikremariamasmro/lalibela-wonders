# Shop

## Purpose
Sells handmade Ethiopian crosses, icons, textiles and gifts, mostly to the diaspora and past travellers, delivered
abroad or to family in Ethiopia. Powers `apps/shop` at `shop.<domain>` and Shop in the admin.

## Scope
In scope (Phase 2):
- Categories, products with variants (size, material) and stock, artisans and their stories; texts in en/de/fr
- A cart in the browser, guest checkout (no customer accounts), prices in the visitor's currency (charged in USD)
- Shipping zones (countries) and rates by method and weight band, set by staff: the checkout estimate; staff confirm the day's real cost on each order before the customer pays
- Orders `placed → paid → cleared → packed → shipped → delivered`, or `cancelled` (by staff, or unpaid after 72 h)
- Payment instructions by email; staff record the payment in Payments; the order is released for packing on it
- Export checklist per order and an itemised receipt ("new handmade item, not an antique")
- A private tracking page per order; emails at each step in the customer's language

Later in Phase 2: DHL Express rates API, catalogue feeds (Google Merchant Center, Meta), cross-links with tours.

Out of scope: recording money (Payments), images (Media), page texts (Content).

## Ownership
- Module code: `shop` · API: `api/src/LalibelaWonders.Modules.Shop` · Admin: Shop module (`apps/admin/src/components/shop`) · Public: `apps/shop` · Schema: `shop`
- Phase: 2 · Status: API, admin and shop site built; receipt PDF, packing slip, DHL rates and feeds to come

## Key entities
Category, Artisan, Product, Variant, StockMovement, ShippingZone, ShippingRate, Order, OrderLine, OrderStatusChange.

## Module Rules
- Prices and totals are computed by the server from the catalogue; the browser sends only variants and quantities.
- Stock is reserved when an order is placed and released if it isn't paid within 72 hours.
- Never list items that are or look antique: every product carries the "new handmade" declaration.
- Payments go through the Payments module (ADR 0007): owner type `order`, one request for the whole order.

## Documents
[Domain model](domain-model.md) · [Data model](data-model.md) · [Workflows](workflows.md) · [API](api-reference.md) · [Permissions](permissions.md) · [Changelog](changelog.md)
