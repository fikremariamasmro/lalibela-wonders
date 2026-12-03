# Domain Model

## Entities

| Entity | Purpose | Notes |
|---|---|---|
| `Booking` | One traveller's request, from the first message to the end of the trip | Reference `LW-2612-0007` (year, month, number in the month), status, source, the tour asked about (snapshot of its code and title), the traveller's contact details and language, dates, party size, message, interests, the staff member handling it |
| `Quote` | What staff offer: lines, total, deposit, validity | A booking can have several (a revised quote replaces the last); the latest sent is current. Snapshot of everything priced. |
| `QuoteLine` | One priced line of a quote | Description, quantity, unit price in USD cents, line total |
| `Traveller` | One person on the trip | Name, nationality, date of birth (optional), dietary needs, notes. No passport numbers online. |
| `BookingStatusChange` | The history | From, to, reason, who, when |

## Status
| Status | Meaning | Reached by |
|---|---|---|
| `enquiry` | A traveller asked; nobody has priced it yet | The public form, or staff adding one |
| `quoted` | A quote was sent | Staff send a quote (again to revise it) |
| `deposit_paid` | The deposit has been received | A recorded payment that covers the deposit (Payments) |
| `confirmed` | The trip is on: guide, rooms and transport are being arranged | Staff confirm a booking with its deposit paid |
| `completed` | The trip has ended | Staff, or the daily job the day after the end date |
| `cancelled` | Stopped after a quote: by the traveller or by us | Staff, with a reason |
| `declined` | An enquiry we won't quote (dates impossible, spam) | Staff, with a reason |

`fully_paid` is shown beside the status when payments cover the total; it isn't a status of its own.

## Business Rules
- **Enquiry** (public): name, email, the traveller's language, consent to be contacted; optional phone/WhatsApp, country, tour, preferred start date (today or later, within two years), flexible dates, adults (1–30), children (0–20), message (≤ 2,000 characters), interests. A filled-in hidden field marks a robot: the API answers as if it worked and stores nothing. At most 5 enquiries per hour from one email address (the per-IP public write limit applies too).
- **Quote:** lines in USD; at least one line; total > 0; deposit 10–100 % of the total (default: the tour's deposit, else 30 %); valid until a date (default 14 days); start date and party size required. A tour line can be filled from the tour's price for the party size (the tier for adults + children), or written by hand. Sending emails the traveller the quote and the payment instructions of the site (Payments), in their language, and asks Payments for a deposit and a balance request (the balance due 30 days before the start, or at once when the trip is sooner).
- **Deposit:** when Payments reports that what is paid covers the deposit, a `quoted` booking becomes `deposit_paid` and staff are told. More money (the balance) only updates what is paid.
- **Confirm:** only from `deposit_paid`; emails the traveller the confirmation. **Complete:** from `confirmed` after the end date. **Cancel:** from `quoted`, `deposit_paid` or `confirmed`, with a reason (refunds are recorded in Payments). **Decline:** only from `enquiry`, with a reason.
- **Snapshot:** a quote stores the tour code and title, its lines and amounts as they were; the booking keeps them whatever the catalog becomes.
- **Reminders** (daily job, 06:00 Lalibela time): balance due in 7 days and not paid → email to the traveller; start tomorrow → staff in-app; ended yesterday → `completed` and, 2 days later, a review request email.

## Trip builder
An enquiry from `/plan` (source `web_builder`) also keeps the traveller's choices: the destinations picked (catalog
ids, at most 12; none means "suggest a route"), the length in days (1–60; the end date follows from the start),
the budget per person without international flights (`under_1500`, `1500_3000`, `3000_5000`, `over_5000` US$) and
where they like to stay (`simple`, `comfort`, `boutique`). Staff see them on the booking's Overview and quote from them.

## Reviews
A `Review` is a traveller's word on their trip: rating 1–5, the text (≤ 2,000 characters), an optional title, the name
shown (as the traveller wrote it, e.g. "Anna S.") and their country, the language, the tour, and its `source`:
`guest` (written through the link in the review email, tied to the booking) or `imported` (added by staff from
Tripadvisor, Google, an email or v1, with a note on where it came from). Status: `pending` → `published` or `hidden`;
staff can move it between published and hidden. Only published reviews show on the site.

- The review email (two days after a completed trip) carries a personal link valid for 90 days: one review per
  booking. Only a hash of the link's token is stored.
- Nothing is published automatically, and imported reviews need a source note, so no review appears that a real
  traveller didn't write.
- The site shows a tour's reviews on its page and the latest on the home page, with the average and count. No
  review markup (stars) is sent to search engines: reviews of a business on its own site don't qualify.

## Invariants
- A booking's reference is unique and never changes. Status changes only along the table above, each with a history row.
- A quote, once sent, isn't changed: a new quote replaces it.
- Amounts are integers in USD cents.

## Cross-Module Relationships

| Module | Relationship | Integration Method |
|---|---|---|
| Catalog | The tour asked about, its prices and deposit for the quote | `ICatalogLookup` (shared query interface, extended with prices) |
| Payments | Payment requests on quote; what is paid; instructions text | `IPaymentLedger` (shared interface, implemented by Payments); `payments.payment_recorded.{owner}` (integration event) |
| Notifications | Emails to travellers, in-app/email/push to staff | `notifications.requested` outbox messages |
| Identity | Staff to notify about a new enquiry | `IStaffDirectory` |
| Audit | Every change | `db.Audit(...)` |
