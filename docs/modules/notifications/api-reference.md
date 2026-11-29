# API Reference

All endpoints follow [API Standards](../../api/api-standards.md). The admin's server calls them
with the signed-in user's access token (see [Identity API](../identity/api-reference.md#admin-app-surface)).

## Route Groups
- Own inbox and settings (authenticated): `/api/v1/notifications/inbox`, `/api/v1/notifications/preferences`, `/api/v1/notifications/push-key`
- Delivery log (permission-checked): `/api/v1/notifications/deliveries`

## Endpoints

| Method | Route | Permission / Public | Purpose |
|---|---|---|---|
| GET | `/inbox` | Authenticated | Own items, newest first, cursor-paged; `?unread=true` filters |
| GET | `/inbox/unread-count` | Authenticated | The bell's number |
| POST | `/inbox/{id}/read` | Authenticated | Mark one read |
| POST | `/inbox/read-all` | Authenticated | Mark all read |
| GET | `/preferences` | Authenticated | Every staff event with its channels: allowed, default, the user's choice, locked |
| PUT | `/preferences` | Authenticated | Set `{ event, channel, enabled }` items; locked ones are refused |
| GET | `/push-key` | Authenticated | The VAPID public key the browser subscribes with |
| GET | `/deliveries` | `notifications.delivery.view` | The log: event, channel, recipient (masked), status, attempts, last result, times; filters `status`, `event`, `channel` |
| POST | `/deliveries/{id}/retry` | `notifications.delivery.manage` | Send a failed delivery again |
| POST | `/test-email` | `notifications.delivery.manage` | Send a test email to the caller, to check the mail settings |

Push subscriptions are registered through Identity (`POST /api/v1/identity/me/push-subscriptions`), which owns them.

## Validation
- `PUT /preferences`: at most 100 items; each event must be a known staff event and each channel one the event allows; locked (mandatory, or in-app) changes answer 400.
- Cursor and limit as in the API standards (limit ≤ 100).
