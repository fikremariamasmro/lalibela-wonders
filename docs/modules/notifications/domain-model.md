# Domain Model

## Entities

| Entity | Purpose | Notes |
|---|---|---|
| NotificationEvent (code, not stored) | One kind of notification a module can raise | Declared in code through Shared `INotificationCatalog`: code, description, channels it may use and their defaults, mandatory flag, field names, texts per language |
| NotificationRequest (outbox payload) | "Notify this recipient of this event with these fields" | Staged by the raising module in the same save as its change; fields encrypted |
| Delivery | One message to one recipient on one channel | Channel, address (email or push endpoint or user id), rendered subject and body, status, attempts, next attempt, last result, sender, correlation id |
| InboxItem | An in-app notification for a staff user | Title, body, link, read-at; created directly (no sending) |
| Preference | A staff user's choice for one event and channel | Absent means the event's default; mandatory events ignore it |

## Channels

| Channel | Recipients | Sender |
|---|---|---|
| `email` | Anyone with an address (staff, customers, invitees) | `Senders.Smtp` (Zoho; Mailpit locally) |
| `in_app` | Staff users | none: stored as an inbox item |
| `push` | Staff users with a push subscription on a device | `Senders.WebPush` (VAPID, RFC 8291) |

## Business Rules
- A request turns into deliveries once (the request id is unique per delivery channel); a request whose event the worker doesn't know is retried, never dropped (ADR 0008).
- **Channel choice:** the event's allowed channels × the recipient's possibilities (an email address; a staff user for in-app and push; push only with a subscription) × the user's preference (default from the event). **Mandatory** events (security, invitations, password reset) ignore preferences for email; in-app is always on for staff.
- **Language:** the request's locale if the event has texts in it, else English.
- **Templates:** `{{field}}` placeholders only. A text that names a field its event doesn't declare fails at startup (catalogue validation), not at send time. Field values are HTML-encoded in the HTML part.
- **Email limits:** at most `Email:MaxPerMinute` and `Email:MaxPerDay` through the platform sender; above them deliveries wait (without using an attempt). A provider "too many" answer pauses email for 15 minutes.
- **Retries:** a retryable failure (timeout, busy server) is tried again after 30 s, doubling, up to 6 attempts; a permanent failure (bad address, rejected) stops at once. A delivery older than 24 hours is given up.
- **Test environment:** when `Email:DevelopmentRecipient` is set, every email goes to it, with the real recipient shown in the subject. Push is sent only to subscriptions of the environment's own users, so nothing crosses environments.
- **Push subscriptions** that the push service answers 404 or 410 for are gone: they are removed (through `IStaffDirectory`).
- **Sensitive content:** after an email that carries a credential link is sent, its stored body is replaced by "(content removed after sending)"; the subject stays for the log.

## Invariants
- A delivery belongs to exactly one request and channel and recipient address.
- A sent delivery is never sent again; a claimed delivery is held by one worker (lease).
- An inbox item belongs to one user and only that user can read or change it.

## Cross-Module Relationships

| Module | Relationship | Integration Method |
|---|---|---|
| Every module that notifies | Declares events and stages requests | `INotificationCatalog` registration; `NotificationRequests.Stage(...)` in its own save |
| Identity | Staff names, emails and push subscriptions; removes dead subscriptions | Shared `IStaffDirectory`, implemented by Identity |
| Audit | Preference changes and test sends are audited | `ModuleDbContext.Audit(...)` |
