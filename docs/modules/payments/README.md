# Payments

## Purpose
Records what each customer owes and has paid for bookings and orders, in one place, so staff
always know the balance. **Phase 1–2: manual** — staff send payment instructions and record
payments they receive. **Later:** a global payment gateway plugs in behind the same records
([ADR 0007](../../architecture/decisions/0007-payments-manual-first.md)).

## Scope
In scope (now):
- Payment requests (deposit, balance, order total) computed by the server from the booking or order
- Payment instructions sent to the customer (bank transfer details, a provider's own payment link pasted by staff, cash on arrival)
- Manual payment recording: amount, currency, method, reference, proof attachment, recorded-by; audited; optional second-person confirmation above a threshold
- Balances, refunds recorded manually, FX rate used for display and records

In scope (later, own provider project each):
- Gateway adapter behind `IPaymentProvider`: hosted checkout, signed webhooks, verify call, reconciliation worker

Out of scope:
- Booking and order status (owned by Bookings and Shop; they react to `payments.payment_recorded`)

## Ownership
- Module code: `payments` · API: `api/src/LalibelaWonders.Modules.Payments` · Admin: `apps/admin/src/features/payments` · Schema: `payments`
- Phase: 1.4 (manual) · Status: planned

## Key entities
PaymentRequest, Payment (method, reference, proof asset id, recorded by, confirmed by), Refund, FxRate. Reserved for the gateway: PaymentAttempt, WebhookEvent.
