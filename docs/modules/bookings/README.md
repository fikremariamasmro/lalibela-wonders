# Bookings

## Purpose
Turns interest into confirmed trips: a traveller's enquiry (about a tour, or a trip of their own), the quote staff
send back with payment instructions, the deposit, the confirmed booking and its travellers, with a clear history staff
can act on from a phone.

## Scope
In scope (Phase 1.4):
- Enquiry from the tours site (a tour page, the contact page) or added by staff (WhatsApp, phone, email)
- Quote built by staff from the tour's prices (or their own lines), sent by email in the traveller's language with payment instructions
- Booking lifecycle `enquiry → quoted → deposit_paid → confirmed → completed`, or `cancelled` / `declined` with a reason
- Travellers (names, nationality, dietary needs, notes; no passport numbers)
- Reminders: balance due, trip tomorrow, review request after the trip

Out of scope: recording money (Payments), tour definitions and prices (Catalog), shop orders (Shop).

## Ownership
- Module code: `bookings` · API: `api/src/LalibelaWonders.Modules.Bookings` · Admin: Tours & Travel › Enquiries and Bookings (`apps/admin/src/components/bookings`) · Public: `apps/web` (enquiry form) · Schema: `bookings`
- Phase: 1.4 · Status: documented, to build

## Key entities
Booking (from the first enquiry to the end of the trip), Quote, QuoteLine, Traveller, BookingStatusChange.

## Module Rules
- One record from enquiry to completed trip, so its history stays together and its reference never changes.
- The price is a snapshot taken when the quote is made; later catalog changes don't alter it.
- `deposit_paid` is set only by a payment recorded in Payments (`payments.payment_recorded`), never by hand.
- Every change is audited; the traveller hears about every step that concerns them, in their language.

## Documents
[Domain model](domain-model.md) · [Data model](data-model.md) · [API reference](api-reference.md) · [Permissions](permissions.md) · [Workflows](workflows.md) · [Changelog](changelog.md)
