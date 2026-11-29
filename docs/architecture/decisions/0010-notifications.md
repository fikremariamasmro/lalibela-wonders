# 0010 Notifications: email, in-app inbox and Web Push from one template catalogue

**Status:** Accepted, 2026-11-29

## Context
Customers need confirmations, quotes, receipts and reminders by email. Staff need to know within
minutes when an enquiry or payment arrives, mostly on a phone. WhatsApp comes later.

## Decision
Ported from BranaPay's notifications design (its ADR 0005), without tenants or merchant senders.
- A **Notifications** module owns templates, deliveries, the in-app inbox and preferences.
- Channels: **email** (customers and staff), **in-app** inbox with a bell and unread count in
  `apps/admin` (staff), **Web Push** to staff devices that opted in through the admin PWA.
  WhatsApp Business Platform is added in Phase 3 as one more sender adapter.
- Each sender is its own project behind `INotificationSender`: `Senders.Smtp`, `Senders.WebPush`,
  later `Senders.WhatsApp`. Development sends email to Mailpit only.
- **Email provider: Zoho** (decided with the product owner). Staff mailboxes on Zoho Mail
  (`hello@`, `bookings@`, `shop@`); the platform sends through Zoho over authenticated SMTP from
  `no-reply@` with `Reply-To` set to the right team mailbox. Zoho Mail's own sending limits suit
  launch volume; if they become a constraint, Zoho ZeptoMail (Zoho's transactional service) is the
  drop-in replacement through the same SMTP sender.
- Events are declared by the module that raises them, with the fields their templates may use and
  default texts in every launch locale. Templates use `{{field}}` only; a template using an
  undeclared field is refused. Staff can edit, preview and test-send templates.
- One branded email layout: logo, brand colours, plain-text part, footer with address, phone,
  WhatsApp and a preferences link. Customer emails are in the booking's language.
- Delivery: a module stages `notifications.requested` in the same save as its change; the worker
  renders one delivery per recipient and channel, claims it, sends, retries with backoff (6
  attempts), and records every attempt with the correlation id.
- Staff preferences per event and channel; security events (login from new device, 2FA changes)
  can't be turned off. Marketing email needs explicit opt-in and has one-click unsubscribe.

## First events
`bookings.enquiry_received` (staff: in-app + push + email; customer: email acknowledgement),
`bookings.quote_sent`, `payments.instructions_sent`, `payments.payment_recorded` (customer
receipt; staff in-app), `bookings.confirmed`, `bookings.balance_due`,
`bookings.trip_tomorrow`, `bookings.review_request`, `identity.password_reset`,
`identity.new_device_login`. Shop events follow in Phase 2.

## Consequences
- Web Push needs VAPID keys in the environment and a service worker in `apps/admin`.
- Email deliverability needs SPF, DKIM and DMARC on the domain before launch.
