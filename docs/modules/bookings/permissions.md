# Permissions

## Permission Codes

| Code | Purpose | Sensitive |
|---|---|---|
| `bookings.view` | See enquiries and bookings, with travellers' contact details | Yes (personal data) |
| `bookings.manage` | Add enquiries, change details, confirm, cancel, decline, complete, travellers | No |
| `bookings.quote` | Price and send quotes | Yes (commits to a price) |

## Role Mapping

| Role | Permissions |
|---|---|
| Admin | all |
| BookingsManager | all three |
| Guide | `bookings.view` |
| Editor, ShopManager | none |

## UI Rules
- Tours & Travel shows **Enquiries** (open: `enquiry`, `quoted`) and **Bookings** (from `deposit_paid` on) with `bookings.view`, each as a list (default) or a month **calendar** (`?view=calendar&month=yyyy-mm`): trips as bars from first to last day, coloured by status; trips without dates show only in the list.
- Buttons show only with their permission; the API checks every one.
