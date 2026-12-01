# Changelog

## Unreleased
- 2026-12-01: Admin: the bell opens a popover (latest 12, All or Unread, mark all as read, settings, view all), as BranaPay's; notification settings moved to My account's Notifications tab (`/notifications/settings` redirects there).
- 2026-12-01: Admin: notifications as message rows (kind icon, unread dot, All and Unread tabs); email and push log as a table with status pills, a side panel per delivery and retry from the row menu; settings as switches per channel saved once changed; test email from the page header with a toast.
- 2026-11-29: full module documentation drafted from the template.
- 2026-11-29: built.
  - Shared contracts: event catalogue, senders, `IStaffDirectory` (Identity implements it), push-service allow-list, `IRecurringJob`.
  - Request handler, renderer and branded email layout, dispatcher with claim, backoff and give-up,
    email gate (per-minute and per-day limits, pause on throttling), development-recipient redirect
    outside production, credential links removed from stored emails after sending, expired push subscriptions removed.
  - Senders: SMTP (MailKit; Zoho on the servers, Mailpit locally) and Web Push (RFC 8291 encryption,
    RFC 8292 VAPID) on .NET's own cryptography. VAPID keys: `scripts/generate-vapid-keys.mjs`; the published development pair is refused outside development.
  - API: inbox, unread count, mark read and all read, preferences, push key, delivery log (masked), retry, test email.
  - Admin: bell with unread count, notifications page, settings (channels per event, "notify me on this device"),
    delivery log with filters, retry and test email; the admin service worker shows pushes and opens their links.
  - Identity's seven security events are declared with their texts; all mandatory.
  - Tests: push encryption round-trip and VAPID verification, catalogue validation (including every real event),
    rendering and encoding, channel rules, masking, redirect, allow-list; 11 pipeline integration tests;
    end-to-end through Mailpit: invitation email → accepted in the admin → two-factor → inbox.
- Fixed with this module (Shared outbox, ADR 0008): waiting for a handler, or for an event no module declares yet,
  no longer uses up the outbox message's attempts, so such messages are never failed while they wait.
- 2026-11-29: with Audit: declares its three action codes; marking inbox items read is `[NotAudited]` (a user's own read state).
- Not yet: editing template texts in the admin (Phase 1.4; texts ship in code); retention clean-up of old
  deliveries and inbox items; German and French texts arrive with the first customer-facing events (Bookings).
