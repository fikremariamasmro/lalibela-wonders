# Permissions

## Permission Codes

| Code | Purpose | Sensitive |
|---|---|---|
| `notifications.delivery.view` | See the delivery log | Yes (recipients' addresses, masked) |
| `notifications.delivery.manage` | Retry a failed delivery, send a test email | No |

Inbox, preferences and the push key need only a signed-in user and act on the caller's own rows.

## Role Mapping

| Role | Permissions |
|---|---|
| Admin | both |
| Editor, BookingsManager, ShopManager, Guide | none |

## UI Rules
- Every staff member has the bell, the inbox and their own notification settings.
- The delivery log is shown only with `notifications.delivery.view`.
