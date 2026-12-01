# Data Model

Tables live in the Postgres schema `payments`.

| Table | Purpose | Key Constraints |
|---|---|---|
| `payment_requests` | What is asked for | PK `id`. `owner_type` (`booking`), `owner_id`, `owner_reference`, `kind` (`deposit`, `balance`), `amount_usd_cents` > 0, `due_on`, `status`, standard columns. Index `(owner_type, owner_id)`. |
| `payments` | Money in and out | PK `id`. `owner_type`, `owner_id`, `owner_reference`, `kind` (`payment`, `refund`), `amount_cents` > 0, `currency` (3 letters), `rate_to_usd` (numeric 18,8), `amount_usd_cents`, `method`, `reference` ≤ 80, `received_on`, `note` ≤ 500, `status`, `recorded_by`, `confirmed_by`, `confirmed_at_utc`, `reject_reason` ≤ 300, standard columns. Unique `(owner_type, owner_id, reference)` where `kind = 'payment'`. Index `(received_on)`, `(status)`. |
| `instructions` | How to pay, per site | PK `site`. `bank_name` ≤ 120, `account_name` ≤ 120, `account_number` ≤ 40, `swift` ≤ 11, `iban` ≤ 34, `translations` (jsonb: locale → `{ text }` ≤ 2,000), standard columns |

## Personal data
Payment references and amounts are linked to a booking's traveller; shown only with `payments.view`.
