using LalibelaWonders.Shared.Observability;
using LalibelaWonders.Shared.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace LalibelaWonders.Shared.Outbox;

/// <summary>Carries out due outbox messages through their type's <see cref="IOutboxHandler"/>. Each
/// message is claimed first (its attempt count is a concurrency token), so two workers never run
/// the same one. A failure is retried with growing delays up to <see cref="MaxAttempts"/>, then
/// marked failed. A message whose type has no handler yet, or whose handler says
/// <see cref="OutboxRetryLaterException"/>, waits <see cref="WaitForHandler"/> and is looked at again,
/// never dropped and never counted as an attempt (ADR 0008).</summary>
public sealed class OutboxDispatcher(AppDbContext db, IEnumerable<IOutboxHandler> handlers, ILogger<OutboxDispatcher> logger, TimeProvider clock)
{
    public const int BatchSize = 50;

    /// <summary>Small, so the slow lane looks again for retries and new work every few minutes.</summary>
    public const int SlowBatchSize = 5;
    public const int MaxAttempts = 8;
    public static readonly TimeSpan Lease = TimeSpan.FromMinutes(2);
    public static readonly TimeSpan WaitForHandler = TimeSpan.FromMinutes(5);

    private readonly Dictionary<string, IOutboxHandler> byType = handlers.ToDictionary(h => h.Type, StringComparer.Ordinal);

    public static TimeSpan Backoff(int attempts) => TimeSpan.FromSeconds(Math.Min(3600, 15 * Math.Pow(2, Math.Max(0, attempts - 1))));

    /// <summary>Every lane at once (tests, and anything that drains the whole outbox).</summary>
    public Task<int> DispatchDueAsync(CancellationToken ct) => DispatchDueAsync(null, ct);

    /// <summary>The due messages of one lane: the slow lane takes the types whose handler says
    /// <see cref="OutboxLane.Slow"/>; the fast lane takes every other type.</summary>
    public async Task<int> DispatchDueAsync(OutboxLane? lane, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var slowTypes = byType.Values.Where(h => h.Lane == OutboxLane.Slow).Select(h => h.Type).ToList();
        var query = db.OutboxMessages.Where(m => m.ProcessedAtUtc == null && m.FailedAtUtc == null && m.NextAttemptAtUtc <= now);
        if (lane == OutboxLane.Slow) query = query.Where(m => slowTypes.Contains(m.Type));
        else if (lane == OutboxLane.Fast) query = query.Where(m => !slowTypes.Contains(m.Type));
        var due = await query.OrderBy(m => m.NextAttemptAtUtc).Take(lane == OutboxLane.Slow ? SlowBatchSize : BatchSize).Select(m => m.Id).ToListAsync(ct);

        var done = 0;
        foreach (var id in due)
        {
            db.ChangeTracker.Clear();
            var message = await db.OutboxMessages.FirstAsync(m => m.Id == id, ct);
            if (message.ProcessedAtUtc is not null || message.FailedAtUtc is not null || message.NextAttemptAtUtc > clock.GetUtcNow()) continue;

            using var correlation = Correlation.Begin(message.CorrelationId ?? message.Id.ToString("N"), logger);
            try
            {
                message.Attempts++;
                message.NextAttemptAtUtc = clock.GetUtcNow() + Lease;
                await db.SaveChangesAsync(ct);
            }
            catch (DbUpdateConcurrencyException)
            {
                continue; // another worker claimed it
            }

            if (!byType.TryGetValue(message.Type, out var handler))
            {
                logger.LogWarning("No handler for outbox message type {Type}; trying {Id} again later", message.Type, message.Id);
                await WaitAsync(message, $"No handler registered for {message.Type}.", ct);
                continue;
            }

            try
            {
                await handler.HandleAsync(message, ct);
                message.ProcessedAtUtc = clock.GetUtcNow();
                message.LastError = null;
                await db.SaveChangesAsync(ct);
                done++;
            }
            catch (OutboxRetryLaterException ex)
            {
                logger.LogWarning("Outbox message {Id} of type {Type} can't be handled yet: {Reason}", message.Id, message.Type, ex.Message);
                await WaitAsync(message, ex.Message, ct);
            }
            catch (Exception ex) when (ex is not OperationCanceledException || !ct.IsCancellationRequested)
            {
                logger.LogError(ex, "Outbox message {Id} of type {Type} failed on attempt {Attempt}", message.Id, message.Type, message.Attempts);
                await RecordFailureAsync(message, ex.Message, ct);
            }
        }
        return done;
    }

    private async Task WaitAsync(OutboxMessage message, string reason, CancellationToken ct)
    {
        message.Attempts--; // the claim counted one; waiting for a handler isn't an attempt
        message.LastError = reason.Length > 2000 ? reason[..2000] : reason;
        message.NextAttemptAtUtc = clock.GetUtcNow() + WaitForHandler;
        await db.SaveChangesAsync(ct);
    }

    private async Task RecordFailureAsync(OutboxMessage message, string error, CancellationToken ct)
    {
        message.LastError = error.Length > 2000 ? error[..2000] : error;
        if (message.Attempts >= MaxAttempts) message.FailedAtUtc = clock.GetUtcNow();
        else message.NextAttemptAtUtc = clock.GetUtcNow() + Backoff(message.Attempts);
        await db.SaveChangesAsync(ct);
    }
}
