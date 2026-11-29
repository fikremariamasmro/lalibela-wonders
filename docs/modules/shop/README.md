# Shop

## Purpose
Sells handmade Ethiopian crosses, icons, textiles and gifts, mostly to the diaspora, with
delivery abroad or to family in Ethiopia. Powers `apps/shop` at `shop.<domain>`.

## Scope
In scope:
- Categories, products, variants (size, material), stock, artisans and their stories
- Cart, guest checkout, multi-currency display, shipping zones and rates by weight
- Orders: placed → payment instructions sent → paid (recorded manually until the gateway) → export clearance → packed → shipped → delivered
- Export compliance checklist and itemised receipt ("new handmade item, not an antique")
- Shipments with tracking numbers; DHL quote API later
- Catalogue feeds for Google Merchant Center and Meta (nightly)

Out of scope:
- Money records (Payments), images (Media)

## Ownership
- Module code: `shop` · API: `api/src/LalibelaWonders.Modules.Shop` · Admin: `apps/admin/src/features/shop` · Public: `apps/shop` · Schema: `shop`
- Phase: 2 · Status: planned

## Key entities
Category, Product, Variant, StockMovement, Artisan, Cart, CartLine, Order, OrderLine, ShippingZone, ShippingRate, Shipment, ExportChecklist.

## Rules (initial)
- Stock is reserved when an order is placed and released if unpaid after a set time (default 72 h, manual payments are slow).
- Never list items that are or look antique.
