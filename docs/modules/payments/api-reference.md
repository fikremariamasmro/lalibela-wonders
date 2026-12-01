# API Reference

Base path `/api/v1/payments`. Staff only.

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/payments?ownerType=&ownerId=&status=&from=&to=&search=&page=&pageSize=` | `payments.view` | Payments and refunds, numbered pages with `total` |
| GET | `/ledger/{ownerType}/{ownerId}` | `payments.view` | Requests, payments, refunds, what is paid and what is due |
| POST | `/payments` | `payments.record` | Record a payment: `{ ownerType, ownerId, amountCents, currency, rateToUsd?, method, reference, receivedOn?, note? }` (`receivedOn` defaults to today, Addis Ababa time) |
| POST | `/refunds` | `payments.record` | Record a refund: `{ ownerType, ownerId, amountCents, currency, rateToUsd?, method, reference?, receivedOn?, reason }` |
| POST | `/payments/{id}/confirm` | `payments.confirm` | Confirm one awaiting confirmation (not by who recorded it) |
| POST | `/payments/{id}/reject` | `payments.confirm` | `{ reason }` |
| GET | `/instructions/{site}` | `payments.view` | A site's payment instructions |
| PUT | `/instructions/{site}` | `payments.settings.manage` | Change them, with `version` |
