# Permissions

## Permission Codes

| Code | Purpose | Sensitive |
|---|---|---|
| `catalog.view` | See tours, destinations, festivals and departures in the admin, drafts included | No |
| `catalog.edit` | Create and edit texts, translations, itineraries, FAQs, images, attractions, festival dates | No |
| `catalog.publish` | Publish, unpublish, archive and restore | No |
| `catalog.prices.manage` | Set price tiers, price on request, single supplement and deposit | Yes (money) |
| `catalog.departures.manage` | Add departures, change their seats, price and status, cancel them | Yes (promises to customers) |

## Role Mapping

| Role | Permissions |
|---|---|
| Admin | all |
| Editor | `catalog.view`, `catalog.edit`, `catalog.publish` |
| BookingsManager | `catalog.view`, `catalog.prices.manage`, `catalog.departures.manage` |
| ShopManager | `catalog.view` |
| Guide | `catalog.view` (to read itineraries) |

Editors write and publish, but can't change what anything costs. Bookings managers set prices
and dates, but can't rewrite the pages. Dave (Admin) does both.

## UI Rules
- The admin's browser calls go through one route handler (`apps/admin/src/app/api/catalog/[...path]`) that passes only the documented paths and methods; the API checks every permission.
- "Tours", "Destinations", "Festivals" and "Departures" appear with `catalog.view`.
- Edit forms are read-only without `catalog.edit`; the Prices tab without `catalog.prices.manage`; departure actions without `catalog.departures.manage`.
- Publish buttons show the problem checklist; they appear only with `catalog.publish`.
