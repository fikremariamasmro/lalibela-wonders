# 0008 Side effects go through an outbox and a separate worker, not Hangfire

**Status:** Accepted, 2026-11-29

## Context
Paying a deposit must reliably send emails, push notifications and revalidate pages, even if the
mail provider is down at that moment. The business plan suggested Hangfire; BranaPay uses an
outbox and a `BackgroundService` worker, which the team already operates.

## Decision
- A use case stages outbox messages in the **same** `SaveChangesAsync` as its change. Nothing
  calls an external service from inside a request except the payment provider's initialize and
  verify calls.
- `LalibelaWonders.Worker` is a separate container running `BackgroundService`s: outbox
  dispatch, notification dispatch, payment reconciliation, FX rate refresh, page revalidation,
  IndexNow pings, catalogue feeds (Phase 2), abandoned-cart and review reminders, heartbeat.
- Each message is processed at most once per handler (processed-message table); deliveries are
  claimed with a lease and concurrency token so two replicas never double-send.
- Failures retry with exponential backoff and give up after a configured age, leaving a visible
  failed record and an alert.

## Revision (2026-11-29): waiting isn't failing
A message whose type has no handler yet, or whose handler throws `OutboxRetryLaterException`
(a notification event no module declares yet), is looked at again every 5 minutes **without
counting an attempt**, so it is never marked failed while it waits. Only real failures use the
backoff and the attempt limit. Modules' recurring work runs through `IRecurringJob`, which only the
worker hosts (`RecurringJobsWorker`).

## Consequences
- No Redis and no Hangfire dashboard; job visibility is in the admin (deliveries, outbox lag) and in logs.
- The worker needs the same configuration as the API (database, R2, providers) and its own health endpoint.

## Revision 2026-11-30: two lanes
The dispatcher took due messages strictly in order, one at a time. After the resource import, a
password-reset email waited behind about 170 image jobs (about 19 s each). Handlers now say which
**lane** they belong to (`IOutboxHandler.Lane`, default `Fast`); `VariantMaker` is `Slow`. The worker
runs one dispatch loop per lane, so slow work never delays emails, notifications or page
revalidation. Messages whose type has no handler yet stay in the fast lane, as before.
