# Workflows

## Payment instructions
An Admin fills in Tours & Travel › Site settings › Payment instructions: bank, account name and number, SWIFT, IBAN,
and per language the text travellers read (other ways to pay, the booking reference as transfer reference). Audit
`payments.instructions.changed`.

## Requests
When Bookings sends a quote it asks for a deposit (due at once) and a balance (due 30 days before the start, or at once
when the trip is sooner). A new quote cancels the open requests of the last. Audit `payments.request.created` /
`payments.request.cancelled`.

## Recording a payment
1. On the booking's Payments tab, staff choose **Record payment**: amount and currency (with the rate for anything but USD), method, the bank's or receipt's reference, the date received and a note.
2. Under USD 2,000 it counts at once: requests covered become `paid` and Bookings is told (`payments.payment_recorded.{owner}`): it updates what is paid, may move the booking to `deposit_paid`, and sends the traveller a receipt in their language (`bookings.payment_received`).
3. From USD 2,000 it waits: staff with `payments.confirm` (not the recorder) get a notification, and confirm or reject with a reason. Only then does it count.
4. Audit `payments.payment.recorded`, `.confirmed`, `.rejected`.

## Refund
The same form with a reason, at most what is paid; the same confirmation rule. Audit `payments.refund.recorded`.

## Notifications raised

| Event | To | Channels |
|---|---|---|
| `payments.confirmation_needed` | Staff with `payments.confirm` | in-app, email |

## Acceptance Criteria
- Requests are created only by the server from the booking's figures; a new quote cancels the old open ones.
- A payment under the threshold counts at once; one at or above it counts only after someone else confirms it.
- What is paid is counted payments less counted refunds in USD; a refund can't exceed it.
- A duplicate bank reference for the same booking is refused.
- Every change is audited and raises `payments.payment_recorded.{owner}` for the owner.
