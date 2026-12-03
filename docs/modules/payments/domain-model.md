# Domain Model

## Entities

| Entity | Purpose | Notes |
|---|---|---|
| `PaymentRequest` | Something a customer is asked to pay | Owner (`booking` and its id and reference), kind (`deposit`, `balance`), amount in USD cents, due date, status (`open`, `paid`, `cancelled`) |
| `Payment` | Money received, or money given back | Owner, kind (`payment`, `refund`), amount and currency as received, the rate to USD and the USD amount, method (`bank_transfer`, `card_link`, `mobile_money`, `cash`, `other`), reference, date received, note, recorded by, status (`counted`, `awaiting_confirmation`, `rejected`), confirmed by |
| `PaymentInstructions` | How to pay, per site and language | Bank, account name, account number, SWIFT/BIC, IBAN (optional), a text per language (other ways to pay, what to write as reference) |

## Business Rules
- **Requests** are made by the server only, from the owner's figures: Bookings asks for a deposit (the quote's deposit) and a balance (total less deposit) when a quote is sent; a new quote cancels the open requests of the last. The browser never sends an amount to be owed.
- **Paid** = counted payments less counted refunds, in USD. A request is `paid` when the paid amount covers it and every earlier request (deposit first, then balance).
- **Recording:** amount > 0; currency `USD`, `EUR`, `GBP` or `ETB`; for anything but USD the rate to USD at which it was received (entered by staff, as the bank or provider applied it); method; reference (the bank's transaction id, the receipt number) unique per owner for payments; received on (not in the future, within two years; today when left empty). Proof photos come later with the gateway work.
- **Second person:** a payment or refund of USD 2,000 or more (setting `Payments:ConfirmAboveUsd`) is `awaiting_confirmation` until another staff member with `payments.confirm` confirms it (or rejects it with a reason). The person who recorded it can't confirm it. Only counted payments change what is paid.
- **Refund:** at most what is paid; a reason is required.
- **Owner:** a payment is recorded only against an owner that has payment requests (a booking with a quote, later an order); a refund never exceeds what is paid.
- **Event:** every change to what is paid raises `payments.payment_recorded.{owner}` (`.booking`, `.order`: one handler each, so a failure in one module never replays the other) `{ ownerType, ownerId, paymentId, kind, amountUsdCents, paidUsdCents }`. The owner's module sends the customer's receipt (for bookings `bookings.payment_received`), because it knows the customer's language and what is still due.
- **Instructions** are shown in the quote and reminder emails and on the booking in the admin. Without instructions for a site, a quote can't be sent.

## Invariants
- A counted payment or refund is never edited or deleted; a mistake is put right with a refund or a new payment, both audited.
- Amounts are integers in minor units (cents); USD amounts are rounded to the cent when converted.

## Cross-Module Relationships

| Module | Relationship | Integration Method |
|---|---|---|
| Bookings | Asks for requests; is told what is paid | `IPaymentLedger` (shared interface); `payments.payment_recorded.{owner}` (integration event) |
| Notifications | Receipts to customers; confirmation requests to staff | `notifications.requested` |
| Audit | Every request, payment, refund, confirmation and instructions change | `db.Audit(...)` |

## Display rates
Prices are stored and charged in US dollars. For visitors, the sites also show them in EUR, GBP and ETB using a
display rate per currency (`payments.exchange_rates`: units per US dollar, source, updated). A worker job
(`payments.exchange_rates`, hourly) refreshes them when they are more than 20 hours old from the public feed in
`Payments:RatesUrl` (default open.er-api.com; only the base currency is sent). A failed fetch keeps the last rates.
After an update the sites' `rates` cache tag is revalidated. `GET /api/v1/public/payments/rates` serves them.
