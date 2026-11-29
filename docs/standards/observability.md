# Observability Standard

- **Logs:** the built-in .NET logger (as BranaPay), JSON console with scopes outside Development and single-line text in Development; Next.js server logs to stdout. Every line
  carries the correlation id, environment and version (`git-sha`). Personal data (email, phone,
  names) is masked; secrets never logged.
- **Traces and metrics:** OpenTelemetry (ASP.NET Core, HttpClient, EF Core, Npgsql) exported via
  OTLP to Grafana Cloud (or Seq). Custom metrics: outbox lag, deliveries pending/failed, payment
  requests overdue, orders awaiting payment > 72 h, revalidation failures.
- **Health:** `/health` on API, worker and all four apps (liveness), `/health/ready` on API and worker
  (database and storage reachable). Used by Docker healthchecks and deploys.
- **Uptime checks** every minute: each public host's home, one tour page, one product page, the API health, admin login page.
- **Alerts** to a Telegram group (and email): site down, 5xx spike,
  deliveries failing, outbox lag > 5 min, backup failed, certificate expiring.
- **Business events** (also sent to GA4 after consent): `enquiry_submitted`, `quote_sent`,
  `deposit_paid`, `booking_confirmed`, `add_to_cart`, `checkout_started`, `order_paid`,
  `order_shipped`, `order_delivered`. The admin dashboard shows them by week.
