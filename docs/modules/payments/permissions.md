# Permissions

## Permission Codes

| Code | Purpose | Sensitive |
|---|---|---|
| `payments.view` | See what is owed and paid, payments and refunds | Yes (money) |
| `payments.record` | Record payments and refunds | Yes (money) |
| `payments.confirm` | Confirm or reject a large payment or refund recorded by someone else | Yes (money) |
| `payments.settings.manage` | Change payment instructions (bank details) | Yes (where customers send money) |

## Role Mapping

| Role | Permissions |
|---|---|
| Admin | all |
| BookingsManager | `payments.view`, `payments.record` |
| ShopManager | `payments.view`, `payments.record` (orders, Phase 2) |
| Editor, Guide | none |

A BookingsManager records; Dave (Admin) confirms large amounts and owns the bank details.
