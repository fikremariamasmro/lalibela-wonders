# Notifications

## Purpose
Tells customers and staff what they need to know, in their language, on the right channel:
booking and order confirmations, quotes, payment instructions and receipts, reminders, and staff
alerts for new enquiries and payments. Design: [ADR 0010](../../architecture/decisions/0010-notifications.md).

## Scope
In scope:
- The event catalogue: each module declares its events (fields, default channels, whether they are mandatory, texts per language)
- Turning a staged `notifications.requested` outbox message into one delivery per recipient and channel
- Channels: **email** (Zoho over SMTP; Mailpit locally), **in-app** inbox for staff (bell, unread count, list), **Web Push** to staff devices
- Dispatch with claim, retries and backoff; a per-minute and per-day email limit (Zoho Mail blocks bursts); every attempt recorded with its correlation id
- Test environment: every email goes to one inbox (`Email:DevelopmentRecipient`)
- Staff preferences per event and channel; security events locked on
- The branded email layout (HTML and plain text)
- Admin: bell and inbox, notification settings, push opt-in on this device, delivery log for admins

Out of scope:
- Deciding *when* something happens (the raising module stages the request)
- Customer accounts and their preferences (customers receive transactional email only)
- Marketing email and newsletters (Content, Phase 3), WhatsApp (Phase 3 sender)
- Editing template texts in the admin (Phase 1.4: texts ship in code until then; see [Changelog](changelog.md))

## Ownership
- Module code: `notifications`
- API project: `api/src/LalibelaWonders.Modules.Notifications`
- Senders: `api/src/LalibelaWonders.Senders.Smtp`, `api/src/LalibelaWonders.Senders.WebPush`
- Admin feature: `apps/admin/src/features/notifications` (bell, inbox, settings, delivery log)
- Public surface: none
- Postgres schema: `notifications`
- Owner: tech lead
- Status: built (Phase 1.1): pipeline, email, in-app, Web Push, admin inbox, settings and log

## Module Rules
- References only `LalibelaWonders.Shared`. Recipients' staff details come from Shared `IStaffDirectory` (implemented by Identity), never from Identity's tables.
- Senders reference only Shared and are registered by the worker; the module never references a sender (architecture test).
- Field values travel encrypted in the outbox and are stored in deliveries only as rendered text; links that act as credentials (invitation, reset) are not kept after the email is sent.
- Every handler checks its permission; inbox and preference actions are on the caller's own rows only.
- All recipient-facing texts exist in English; customer-facing events also in German and French.

## Documents
- [Domain Model](domain-model.md)
- [Data Model](data-model.md)
- [API Reference](api-reference.md)
- [Permissions](permissions.md)
- [Workflows](workflows.md)
- [Changelog](changelog.md)
