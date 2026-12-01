# Payments

## Purpose
Records what each customer owes and has paid for bookings (and later orders), in one place, so staff always know the
balance. **Now: manual**: staff send payment instructions and record the payments they receive. **Later:** a global
payment gateway plugs in behind the same records ([ADR 0007](../../architecture/decisions/0007-payments-manual-first.md)).

## Scope
In scope (Phase 1.4):
- Payment requests (deposit, balance) computed by the server from the booking's quote
- Payment instructions per site and language (bank transfer details, how to pay by card link or cash), sent with quotes and reminders
- Recording a payment received: amount, currency, rate to USD, method, reference, date, note; audited
- A second staff member confirms a payment above a set amount before it counts
- Refunds recorded the same way
- What is owed and paid per booking, and a payments list for the business

Later: a gateway adapter behind `IPaymentProvider` (hosted checkout, signed webhooks, reconciliation); shop orders (Phase 2).

Out of scope: booking status (Bookings reacts to `payments.payment_recorded`).

## Ownership
- Module code: `payments` · API: `api/src/LalibelaWonders.Modules.Payments` · Admin: the booking's Payments tab, Tours & Travel › Payments, Site settings › Payment instructions · Schema: `payments`
- Phase: 1.4 (manual) · Status: documented, to build

## Key entities
PaymentRequest, Payment (a payment or a refund), PaymentInstructions. Reserved for the gateway: PaymentAttempt, WebhookEvent.

## Documents
[Domain model](domain-model.md) · [Data model](data-model.md) · [API reference](api-reference.md) · [Permissions](permissions.md) · [Workflows](workflows.md) · [Changelog](changelog.md)
