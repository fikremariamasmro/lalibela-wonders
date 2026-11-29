using LalibelaWonders.Modules.Notifications.Persistence;
using LalibelaWonders.Modules.Notifications.Persistence.Entities;
using LalibelaWonders.Shared.Configuration;
using LalibelaWonders.Shared.Hosting;
using LalibelaWonders.Shared.Notifications;
using LalibelaWonders.Shared.Observability;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace LalibelaWonders.Modules.Notifications.Infrastructure;

/// <summary>Sends due deliveries through their channel's sender (docs/modules/notifications/workflows.md#sending).
/// Each is claimed first, so two workers never send the same one. Email goes through the gate: while
/// its limits are full or it is paused, deliveries wait without using an attempt.</summary>
internal sealed class DeliveryDispatcher(NotificationsDbContext db, IEnumerable<INotificationSender> senders, IStaffDirectory staff,
    EmailGate gate, NotificationOptions options, TimeProvider clock, ILogger<DeliveryDispatcher> logger) : IRecurringJob
{
    public const string RemovedBody = "(content removed after sending)";
    public static readonly TimeSpan Lease = TimeSpan.FromMinutes(2);

    private readonly Dictionary<string, INotificationSender> byChannel = senders.GroupBy(s => s.Channel).ToDictionary(g => g.Key, g => g.First());

    public string Name => "notifications.dispatch";
    public TimeSpan Interval => TimeSpan.FromSeconds(3);
    public int BatchSize => 50;

    public static TimeSpan Backoff(int attempts) => TimeSpan.FromSeconds(Math.Min(3600, 30 * Math.Pow(2, Math.Max(0, attempts - 1))));

    public async Task<int> RunAsync(CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var due = await db.Deliveries.Where(d => d.Status == DeliveryStatus.Pending && d.NextAttemptAtUtc <= now)
            .OrderBy(d => d.NextAttemptAtUtc).Take(BatchSize).Select(d => d.Id).ToListAsync(ct);

        var handled = 0;
        foreach (var id in due)
        {
            db.ChangeTracker.Clear();
            var delivery = await db.Deliveries.FirstAsync(d => d.Id == id, ct);
            if (delivery.Status != DeliveryStatus.Pending || delivery.NextAttemptAtUtc > clock.GetUtcNow()) continue;
            using var correlation = Correlation.Begin(delivery.CorrelationId ?? delivery.RequestId.ToString("N"), logger);
            try
            {
                delivery.NextAttemptAtUtc = clock.GetUtcNow() + Lease;
                await db.SaveChangesAsync(ct);
            }
            catch (DbUpdateConcurrencyException)
            {
                continue; // another worker claimed it
            }
            await SendAsync(delivery, ct);
            handled++;
        }
        return handled;
    }

    private async Task SendAsync(Delivery delivery, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        if (now - delivery.CreatedAtUtc > options.GiveUpAfter)
        {
            await FinishAsync(delivery, DeliveryStatus.Failed, "Given up: not delivered within the time allowed.", ct);
            return;
        }
        if (!byChannel.TryGetValue(delivery.Channel, out var sender))
        {
            // No sender for the channel in this deployment (push without keys): wait, it may be configured.
            delivery.LastResult = $"No {delivery.Channel} sender is configured.";
            delivery.NextAttemptAtUtc = now + TimeSpan.FromMinutes(10);
            await db.SaveChangesAsync(ct);
            return;
        }

        ChannelMessage message;
        if (delivery.Channel == NotificationChannels.Email)
        {
            if (await gate.HoldUntilAsync(db, ct) is { } until)
            {
                delivery.LastResult = "Waiting for the email sending limit.";
                delivery.NextAttemptAtUtc = until;
                await db.SaveChangesAsync(ct);
                return;
            }
            var (address, subject) = Redirect(options, delivery.Address, delivery.Subject);
            message = new ChannelMessage(delivery.Id, delivery.Channel, address, subject, delivery.TextBody, delivery.HtmlBody, delivery.Link);
        }
        else if (delivery.Channel == NotificationChannels.Push)
        {
            var target = Guid.TryParse(delivery.Address, out var subscriptionId) ? await staff.FindPushSubscriptionAsync(subscriptionId, ct) : null;
            if (target is null)
            {
                await FinishAsync(delivery, DeliveryStatus.Skipped, "The device is no longer subscribed.", ct);
                return;
            }
            message = new ChannelMessage(delivery.Id, delivery.Channel, target.Endpoint, delivery.Subject, delivery.TextBody, null, delivery.Link, target);
        }
        else
        {
            await FinishAsync(delivery, DeliveryStatus.Failed, $"Unknown channel {delivery.Channel}.", ct);
            return;
        }

        ChannelResult result;
        try
        {
            result = await sender.SendAsync(message, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !ct.IsCancellationRequested)
        {
            logger.LogError(ex, "Sender {Sender} failed on delivery {DeliveryId}", sender.Name, delivery.Id);
            result = ChannelResult.TryAgain(ex.Message);
        }

        delivery.Attempts++;
        delivery.Sender = sender.Name;
        if (result.Delivered)
        {
            delivery.SentAtUtc = clock.GetUtcNow();
            if (delivery.Sensitive) { delivery.TextBody = RemovedBody; delivery.HtmlBody = null; }
            await FinishAsync(delivery, DeliveryStatus.Sent, result.Detail, ct);
            return;
        }
        if (result.Throttled) gate.Pause(clock.GetUtcNow() + options.ThrottlePause);
        if (result.Gone && message.Push is { } push)
        {
            await staff.RemovePushSubscriptionAsync(push.SubscriptionId, ct);
            await FinishAsync(delivery, DeliveryStatus.Skipped, result.Detail, ct);
            return;
        }
        if (result.Retryable && delivery.Attempts < options.MaxAttempts)
        {
            delivery.LastResult = Trim(result.Detail);
            delivery.NextAttemptAtUtc = clock.GetUtcNow() + (result.Throttled ? options.ThrottlePause : Backoff(delivery.Attempts));
            await db.SaveChangesAsync(ct);
            logger.LogWarning("Delivery {DeliveryId} on {Channel} will be retried: {Result}", delivery.Id, delivery.Channel, result.Detail);
            return;
        }
        logger.LogWarning("Delivery {DeliveryId} on {Channel} failed: {Result}", delivery.Id, delivery.Channel, result.Detail);
        await FinishAsync(delivery, DeliveryStatus.Failed, result.Detail, ct);
    }

    /// <summary>Outside production a development recipient catches every email, with the real recipient in the subject.</summary>
    internal static (string Address, string? Subject) Redirect(NotificationOptions options, string address, string? subject) =>
        options.DevelopmentRecipient is { } catcher && options.Environment != DeploymentKind.Production
            ? (catcher, $"[{options.Environment.ToString().ToUpperInvariant()} → {address}] {subject}")
            : (address, subject);

    private async Task FinishAsync(Delivery delivery, string status, string detail, CancellationToken ct)
    {
        delivery.Status = status;
        delivery.LastResult = Trim(detail);
        await db.SaveChangesAsync(ct);
    }

    private static string Trim(string value) => value.Length > 500 ? value[..500] : value;
}

/// <summary>The email limits (Zoho Mail blocks an account that sends in bursts): sent emails in the
/// last minute and day are counted in the database, so every worker shares them; a provider's
/// "too many" answer pauses email in this worker.</summary>
internal sealed class EmailGate(NotificationOptions options, TimeProvider clock)
{
    private DateTimeOffset pausedUntil;

    public void Pause(DateTimeOffset until) { if (until > pausedUntil) pausedUntil = until; }

    public async Task<DateTimeOffset?> HoldUntilAsync(NotificationsDbContext db, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        if (pausedUntil > now) return pausedUntil;
        var minuteAgo = now.AddMinutes(-1);
        var sentLastMinute = await db.Deliveries.CountAsync(d => d.Channel == NotificationChannels.Email && d.SentAtUtc >= minuteAgo, ct);
        if (sentLastMinute >= options.EmailMaxPerMinute) return now.AddSeconds(20);
        if (options.EmailMaxPerDay > 0)
        {
            var dayAgo = now.AddDays(-1);
            var sentLastDay = await db.Deliveries.CountAsync(d => d.Channel == NotificationChannels.Email && d.SentAtUtc >= dayAgo, ct);
            if (sentLastDay >= options.EmailMaxPerDay) return now.AddMinutes(15);
        }
        return null;
    }
}
