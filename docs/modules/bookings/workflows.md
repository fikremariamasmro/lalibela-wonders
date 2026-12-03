# Workflows

## Enquiry from the tours site
1. On a tour page ("Send an enquiry") or the contact page, the traveller fills in the form in their language; the tour is filled in when they came from one.
2. The site's route handler forwards it to the API, which checks it, gives it a reference and stores it as `enquiry`.
3. The traveller gets an email in their language: we have it, what happens next, the reference, WhatsApp for anything urgent. Staff with `bookings.view` get it in-app, by email and push: "New enquiry LW-2612-0007: 4-Day Lalibela, 2 adults, 12 Jan".
4. Audit `bookings.booking.enquiry_received` (actor: none).

## Trip builder
1. "Plan your trip" in the site header opens `/{lang}/plan`: four steps (where, when and how long, style and budget, contact), with a live summary beside them.
2. It sends the same public enquiry with `source: "builder"` and the choices; validation errors take the visitor back to the step with the field.
3. The enquiry lands in Enquiries like any other, marked "The trip builder"; the staff email names it "your 10-day trip through Ethiopia".

## Quote
1. Staff open the enquiry, choose **Make a quote**: the tour's price for the party size fills the first line; they adjust dates, lines, deposit %, validity and a note.
2. **Send** saves the quote, moves the booking to `quoted`, asks Payments for a deposit request and a balance request, and emails the traveller the quote with the site's payment instructions, in their language.
3. A new quote can be sent while `quoted`: it replaces the last one (and its payment requests).
4. Audit `bookings.quote.sent`.

## Payment and confirmation
1. Staff record the money in Payments (see Payments workflows). Payments raises `payments.payment_recorded.{owner}`.
2. Bookings updates what is paid; a `quoted` booking whose deposit is covered becomes `deposit_paid`, and staff are told.
3. Staff check guide, rooms and transport and choose **Confirm**: the booking is `confirmed` and the traveller gets the confirmation email.

## Cancel, decline, complete
- **Cancel** (with a reason) from `quoted`, `deposit_paid` or `confirmed`; the traveller is told by staff in their own words (no automatic email); refunds are recorded in Payments.
- **Decline** an enquiry with a reason (dates impossible, not a real enquiry).
- **Complete** after the end date, by staff or the daily job.

## Reminders (daily job)
- Balance due in 7 days and unpaid: email to the traveller with the instructions again.
- Start tomorrow: in-app to staff.
- Ended yesterday: `completed`; two days later a review request email.

## Reviews
1. Two days after a trip ends the traveller gets `bookings.review_request` in their language, with a personal link to
   `/{lang}/review/{token}` and, as before, a word about Tripadvisor and Google.
2. The review page shows their trip and asks for stars, a few words, the name to show and consent to publish. Sent
   once; the link then says thank you.
3. Staff get `bookings.review_received` and open Tours & Travel › Reviews: read it, then Publish or Hide. Staff can
   also add a review from elsewhere (with its source), and the v1 testimonials arrive as pending for Dave to check.
4. Publishing or hiding revalidates the sites' `reviews` tag.

## Notifications raised

| Event | To | Channels |
|---|---|---|
| `bookings.enquiry_received` | Traveller | email (mandatory) |
| `bookings.enquiry_new` | Staff with `bookings.view` | in-app, email, push |
| `bookings.quote_sent` | Traveller | email (mandatory) |
| `bookings.deposit_received` | Staff with `bookings.view` | in-app, email |
| `bookings.booking_confirmed` | Traveller | email (mandatory) |
| `bookings.balance_reminder` | Traveller | email |
| `bookings.trip_tomorrow` | Staff | in-app |
| `bookings.review_request` | Traveller | email |

## Acceptance Criteria
- An enquiry from the site arrives as `enquiry` with a reference, emails the traveller in their language and tells staff.
- A robot (hidden field filled) is answered as if it worked and nothing is stored; the sixth enquiry in an hour from one email address is refused (409), with the WhatsApp number for anything urgent.
- A quote is priced from the tour for the party size, sends the email with instructions, creates the deposit and balance requests, and moves the booking to `quoted`.
- A payment covering the deposit moves it to `deposit_paid`; confirming is possible only then.
- Every status change is in the history and the audit log; permissions as in [Permissions](permissions.md).
