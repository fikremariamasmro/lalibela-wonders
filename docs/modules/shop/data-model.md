# Data Model

Tables live in the Postgres schema `shop`. Amounts are integers in USD cents; weights in grams.

| Table | Purpose | Key Constraints |
|---|---|---|
| `categories` | Shelves | PK `id`. `code` unique, `cover_image_id`, `sort_order`, `status`, `translations` (jsonb: name, summary, seoTitle, seoDescription, status) |
| `artisans` | Makers | PK `id`. `name` ≤ 120, `destination_id` (Catalog), `photo_id`, `translations` (jsonb: story ≤ 4,000), `sort_order`, `active` |
| `products` | Pieces | PK `id`. `code` unique (`LWS-001`), `category_id` FK, `artisan_id` FK null, `materials` (text[]), `origin_destination_id`, `hs_code` ≤ 12, `weight_grams`, `cover_image_id`, `gallery_image_ids` (uuid[]), `featured`, `sort_order`, `status`, `translations` (jsonb: title, summary, body ≤ 8,000, care, seoTitle, seoDescription, status), `published_at_utc` |
| `variants` | Buyable options | PK `id`. FK `product_id` (cascade). `sku` unique, `position`, `translations` (jsonb: option), `price_cents` > 0, `weight_grams` > 0, `on_hand` ≥ 0, `reserved` ≥ 0 with check `reserved <= on_hand`, `active` |
| `stock_movements` | Stock history | PK `id`. FK `variant_id`. `change`, `reason`, `order_id`, `note` ≤ 200, `by`, `at_utc` |
| `slugs` | Addresses | PK `id`. `entity_type` (`product`, `category`), `entity_id`, `locale`, `slug` ≤ 80, `is_current`. Unique `(entity_type, locale, slug)` |
| `shipping_zones` | Destinations | PK `id`. `name` ≤ 80, `countries` (text[], ISO alpha-2), `active`, `sort_order` |
| `shipping_rates` | Prices | PK `id`. FK `zone_id` (cascade). `method` (`standard`, `express`), `max_weight_grams`, `price_cents`, `days_min`, `days_max`. Unique `(zone_id, method, max_weight_grams)` |
| `orders` | Purchases | PK `id`. `reference` unique. `status`. `name` ≤ 120, `email` ≤ 254, `phone` ≤ 20, `locale`, `address` (jsonb: name, line1, line2, city, region, postalCode, country), `method`, `subtotal_cents`, `shipping_cents`, `total_cents`, `paid_cents`, `weight_grams`, `reserved_until_utc`, `shipping_confirmed_at_utc` (null = checkout estimate, not yet confirmed), `shipping_confirmed_by`, `checklist` (jsonb), `cleared_by`, `cleared_at_utc`, `carrier`, `tracking_number`, `shipped_at_utc`, `delivered_at_utc`, `cancel_reason`, `tracking_token_hash` (unique), `gift_message` ≤ 300, `note` ≤ 1,000, `consent_at_utc`. Index `(status, created_at_utc)`, `(email, created_at_utc)` |
| `order_lines` | What was bought | PK `id`. FK `order_id` (cascade). `variant_id`, `product_id`, `title`, `option`, `sku`, `unit_cents`, `quantity` 1–10, `weight_grams` |
| `status_changes` | History | PK `id`. FK `order_id` (cascade). `from_status`, `to_status`, `reason`, `by`, `at_utc` |
| `reference_counters` | Numbering | PK `month`, `last` |

Standard columns: `created_at_utc`, `updated_at_utc`, `row_version` (`xmin`).

## Personal data
Customers' names, emails, phones and addresses: shown only to staff with `shop.orders.view`, never logged, kept for
accounting (7 years for orders) and then anonymised.
