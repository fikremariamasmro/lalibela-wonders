# Changelog

## Unreleased
- 2026-12-03: Request kind `full` (shop orders). The payment event is per owner type (`payments.payment_recorded.booking`, `.order`) so each module has its own handler; a test checks every outbox type has one handler.
- 2026-12-01: Display rates (EUR, GBP, ETB per US$), refreshed daily by a worker job; public endpoint for the sites.
- 2026-12-01: Admin: Tours & Travel › Payments lists every payment and refund, with those waiting for confirmation called out.
- 2026-12-01: Admin: Payments tab on each booking (what is owed, record payment or refund, confirm or reject large amounts) and Site settings › Payment instructions. Bank labels in emails translated (Kontoinhaber, Titulaire du compte…). API and worker images carry full ICU.
- 2026-12-01: API built: ledger per owner, recording with confirmation above USD 2,000, refunds limited to what is paid, instructions per site seeded empty; the received date defaults to today; receipts are sent by the owner's module.
- 2026-12-01: Documented for Phase 1.4: requests from quotes, manual recording with a second person above USD 2,000, refunds, instructions per site and language.
