# Permissions

## Permission Codes

| Code | Purpose | Sensitive |
|---|---|---|
| `shop.view` | See the shop's products, categories, artisans and shipping | No |
| `shop.catalog.manage` | Write products, variants, stock, categories and artisans; publish | No |
| `shop.orders.view` | See orders with customers' contact details and addresses | Yes (personal data) |
| `shop.orders.manage` | Clear, pack, ship, deliver and cancel orders | No |
| `shop.settings.manage` | Shipping zones and rates | No |

## Role Mapping

| Role | Permissions |
|---|---|
| Admin | all |
| ShopManager | all five |
| Editor | `shop.view`, `shop.catalog.manage` |
| BookingsManager, Guide | none |

Payments on orders use the Payments permissions (`payments.view`, `payments.record`, `payments.confirm`).

## UI Rules
- The admin's Shop module shows Overview, Orders, Products, Categories, Artisans, Shipping, Pages, Photos and Site
  settings (with Payment instructions); each tab with its permission. Orders open pending payment first.
