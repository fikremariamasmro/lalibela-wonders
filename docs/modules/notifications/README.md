# Notifications

## Purpose
Tells customers and staff what they need to know, in their language: booking and order
confirmations, quotes, payment instructions and receipts, reminders, and staff alerts for new
enquiries and payments.

## Scope
In scope:
- Event catalogue declared by each module, templates per event × channel × locale, preview and test send
- Channels: email (Zoho, SMTP), in-app inbox for staff (bell + unread count), Web Push to staff devices; WhatsApp in Phase 3
- Deliveries with claim, retry and backoff; every attempt recorded with correlation id
- Staff preferences per event and channel; marketing opt-in and unsubscribe

Out of scope:
- Deciding *when* something happens (the raising module does), newsletter campaigns (Phase 3, Content)

## Ownership
- Module code: `notifications` · API: `api/src/LalibelaWonders.Modules.Notifications` · Senders: `LalibelaWonders.Senders.Smtp`, `.WebPush` · Admin: `apps/admin/src/features/notifications` · Schema: `notifications`
- Phase: 1.1 (framework), 1.4 (business events) · Status: planned
- Design: [ADR 0010](../../architecture/decisions/0010-notifications.md)

## Key entities
NotificationTemplate (versioned), NotificationRequest, NotificationDelivery, InboxItem, NotificationPreference.
