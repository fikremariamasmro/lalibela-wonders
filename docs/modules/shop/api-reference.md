# API Reference

Base path `/api/v1`. Staff routes need sign-in and the permission shown; public routes are rate limited per IP.

## Public (`/public/shop`)
| Method | Path | What |
|---|---|---|
| GET | `/categories?locale=` | Published categories with product counts |
| GET | `/products?locale=&category=&artisan=&maxPrice=&sort=` | Published products (cards: title, lowest and highest price, cover and a second photo, in stock and how many left) |
| GET | `/products/{slug}?locale=` | A product page: texts, variants with price and availability, images, artisan, origin |
| GET | `/artisans?locale=` | Active artisans |
| POST | `/shipping/quote` | `{ country, lines: [{ variantId, quantity }] }` → methods with price and days |
| POST | `/orders` | Checkout: `{ locale, name, email, phone?, address, method, lines, giftMessage?, consent, website, turnstile? }` → 201 `{ reference, trackingToken }` |
| GET | `/orders/track/{token}?locale=` | The order as its customer sees it |

## Staff (`/shop`)
| Method | Path | Permission | What |
|---|---|---|---|
| GET/POST/PUT | `/categories`, `/categories/{id}`, `/categories/{id}/translations/{locale}` | `shop.view` / `shop.catalog.manage` | Categories |
| GET/POST/PUT | `/artisans`, `/artisans/{id}` | `shop.view` / `shop.catalog.manage` | Artisans |
| GET/POST/PUT | `/products`, `/products/{id}`, `/products/{id}/translations/{locale}`, `/products/{id}/variants` | `shop.view` / `shop.catalog.manage` | Products and variants |
| POST | `/products/{id}/(publish|unpublish|archive)` | `shop.catalog.manage` | Status |
| POST | `/variants/{id}/stock` | `shop.catalog.manage` | `{ change, reason, note }` (received, adjusted) |
| GET/PUT | `/shipping` | `shop.view` / `shop.settings.manage` | Zones and rates |
| GET | `/orders?status=&search=&page=&pageSize=` | `shop.orders.view` | Orders |
| GET | `/orders/summary` | `shop.orders.view` | Counts for the overview |
| GET | `/orders/{id}` | `shop.orders.view` | One order, with lines, history and actions |
| POST | `/orders/{id}/shipping` | `shop.orders.manage` | `{ version, shippingCents (0–500,000), note? (≤ 500) }`; only while `placed`; sets the real shipping cost, replaces the Payments request, restarts the reservation, emails `shop.shipping_confirmed` (or settles the order if already paid) |
| PUT | `/orders/{id}/checklist` | `shop.orders.manage` | `{ version, items }`; all ticked → `cleared` |
| POST | `/orders/{id}/(pack|ship|deliver|cancel)` | `shop.orders.manage` | Ship: `{ carrier, trackingNumber }`; cancel: `{ reason }` |
