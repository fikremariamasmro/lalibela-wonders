# Bookings

## Purpose
Turns interest into confirmed trips: enquiries, custom trip requests, quotes, bookings and their
travellers, with a clear status history staff can act on from a phone.

## Scope
In scope:
- Enquiry (contact form, tour page, WhatsApp hand-off), custom trip request (dates, travellers, interests, budget)
- Quote built by staff from catalog prices, sent by email with payment instructions
- Booking lifecycle `Enquiry → Quoted → DepositPaid → Confirmed → Completed / Cancelled`, with reasons
- Travellers (names, nationality, dietary needs — no passport numbers online)
- Reminders: balance due, trip tomorrow, review request after the trip

Out of scope:
- Recording or collecting money (Payments), tour definitions and prices (Catalog)

## Ownership
- Module code: `bookings` · API: `api/src/LalibelaWonders.Modules.Bookings` · Admin: `apps/admin/src/features/bookings` · Public: `apps/web/src/features/booking` · Schema: `bookings`
- Phase: 1.4 · Status: planned

## Key entities
Enquiry, CustomTripRequest, Quote, QuoteLine, Booking, Traveller, BookingStatusChange.

## Rules (initial)
- The price on a booking is a snapshot from the catalog at quote time; later price changes don't alter it.
- `DepositPaid` is set only by a payment recorded in Payments (manual today, gateway later).
