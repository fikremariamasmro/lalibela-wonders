# 0007 Payments are recorded manually first; a global gateway plugs in later

**Status:** Accepted, 2026-11-29 (decided with the product owner)

## Context
Tour deposits and shop orders come mostly from abroad. A global payment gateway will be
integrated later; which one, and when, is not decided. Until then the business collects payments
the way it does today (bank transfer, a provider's payment link sent by staff, cash on arrival)
and needs the platform to keep track of what is owed and paid.

## Decision
- A provider-neutral **Payments** module owns `PaymentRequest`, `Payment`, `Refund` and `FxRate`.
  Bookings and Shop both use it, so the flow is built once.
- **Now (Phase 1–2), manual:**
  - the server computes what is owed (deposit %, balance, order total) from the booking or order; the browser never sends an amount;
  - staff send payment instructions from the admin (bank details template, or a payment link they paste), as an email in the customer's language;
  - staff record a received payment: amount, currency, method, reference, optional proof image, recorded-by; it is audited and raises `payments.payment_recorded`;
  - Bookings moves to `DepositPaid`/`Confirmed` and Shop releases the order for packing only on that event;
  - payments above a configurable amount need confirmation by a second staff member;
  - refunds are recorded the same way.
- **Later, gateway:** a provider adapter project behind `IPaymentProvider` (hosted checkout page so
  we stay in PCI DSS SAQ A scope, signature-verified idempotent webhooks, verify call, a
  reconciliation worker), writing the same `Payment` records. A new ADR names the gateway when it is chosen.
- Prices are stored in USD; EUR, GBP and ETB shown from a daily FX rate; the rate used is stored on each request and payment.

## Consequences
- No payment keys, webhooks or provider accounts in Phase 1–2; the launch does not wait on a gateway.
- Customers can't pay instantly online at launch; the booking and checkout pages say clearly
  that payment instructions follow by email within the stated time, and WhatsApp is offered.
- The "10% of enquiries confirmed online with a deposit" KPI is measured on recorded deposits until the gateway lands.
- The API keeps public write endpoints few (no webhook endpoints yet).
