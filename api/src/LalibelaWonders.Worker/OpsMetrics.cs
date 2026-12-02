using System.Diagnostics.Metrics;
using LalibelaWonders.Shared.Hosting;
using LalibelaWonders.Shared.Persistence;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Worker;

/// <summary>
/// The numbers the alerts watch (docs/standards/observability.md): outbox messages waiting and the oldest one's age,
/// email and push deliveries pending or failed, payments waiting for a second person, and unread reviews. Read from the
/// database once a minute; the gauges report the last reading. Runs only when telemetry is on.
/// </summary>
internal sealed class OpsMetrics(IServiceScopeFactory scopes, ILogger<OpsMetrics> log) : BackgroundService
{
    private volatile Reading last = new(0, 0, 0, 0, 0, 0);

    private sealed record Reading(long OutboxPending, double OutboxOldestSeconds, long DeliveriesPending, long DeliveriesFailed, long PaymentsAwaiting, long ReviewsToRead);

    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        Telemetry.Meter.CreateObservableGauge("lw.outbox.pending", () => last.OutboxPending, "{message}", "Outbox messages not yet handled");
        Telemetry.Meter.CreateObservableGauge("lw.outbox.oldest_age", () => last.OutboxOldestSeconds, "s", "Age of the oldest outbox message not yet handled");
        Telemetry.Meter.CreateObservableGauge("lw.notifications.deliveries", () => new[]
        {
            new Measurement<long>(last.DeliveriesPending, new KeyValuePair<string, object?>("status", "pending")),
            new Measurement<long>(last.DeliveriesFailed, new KeyValuePair<string, object?>("status", "failed")),
        }, "{delivery}", "Email and push deliveries by status");
        Telemetry.Meter.CreateObservableGauge("lw.payments.awaiting_confirmation", () => last.PaymentsAwaiting, "{payment}", "Payments waiting for a second person");
        Telemetry.Meter.CreateObservableGauge("lw.reviews.to_read", () => last.ReviewsToRead, "{review}", "Reviews waiting to be read");

        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(1));
        do
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>().Database;
                long Count(FormattableString sql) => db.SqlQuery<long>(sql).AsEnumerable().First();
                var oldest = db.SqlQuery<double?>($"SELECT extract(epoch FROM now() - min(created_at_utc))::float8 AS \"Value\" FROM outbox.messages WHERE processed_at_utc IS NULL").AsEnumerable().First();
                last = new Reading(
                    Count($"SELECT count(*) AS \"Value\" FROM outbox.messages WHERE processed_at_utc IS NULL"),
                    oldest ?? 0,
                    Count($"SELECT count(*) AS \"Value\" FROM notifications.deliveries WHERE status = 'pending'"),
                    Count($"SELECT count(*) AS \"Value\" FROM notifications.deliveries WHERE status = 'failed'"),
                    Count($"SELECT count(*) AS \"Value\" FROM payments.payments WHERE status = 'awaiting_confirmation'"),
                    Count($"SELECT count(*) AS \"Value\" FROM bookings.reviews WHERE status = 'pending'"));
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                log.LogWarning(e, "Couldn't read the operations metrics; keeping the last reading.");
            }
        } while (await timer.WaitForNextTickAsync(ct));
    }
}
