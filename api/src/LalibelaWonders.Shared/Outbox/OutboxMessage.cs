using LalibelaWonders.Shared.Observability;

namespace LalibelaWonders.Shared.Outbox;

/// <summary>A side effect staged in the same transaction as the change that causes it, and
/// carried out later by the worker: a notification, a page revalidation, a search engine ping.</summary>
public sealed class OutboxMessage
{
    public Guid Id { get; set; }

    /// <summary>A stable code such as <c>notifications.requested</c>; the worker routes on it.</summary>
    public string Type { get; set; } = string.Empty;

    /// <summary>The message body as JSON.</summary>
    public string Payload { get; set; } = "{}";
    public string? CorrelationId { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset? ProcessedAtUtc { get; set; }

    /// <summary>Set when the worker gave up after its last attempt; the message stays for inspection.</summary>
    public DateTimeOffset? FailedAtUtc { get; set; }
    public int Attempts { get; set; }
    public DateTimeOffset NextAttemptAtUtc { get; set; }
    public string? LastError { get; set; }

    public static OutboxMessage Create(string type, string payload) => new()
    {
        Id = Guid.CreateVersion7(),
        Type = type,
        Payload = payload,
        CorrelationId = Correlation.Current,
        CreatedAtUtc = DateTimeOffset.UtcNow,
        NextAttemptAtUtc = DateTimeOffset.UtcNow,
    };
}

/// <summary>Thrown by a handler that can't act on a message yet (an event no module declares yet):
/// the dispatcher keeps the message and looks again later, without counting an attempt.</summary>
public sealed class OutboxRetryLaterException(string reason) : Exception(reason);

/// <summary>Carries out one type of outbox message. Registered by the module that owns the message
/// type and run by the worker. It must be safe to run twice for the same message.</summary>
public interface IOutboxHandler
{
    string Type { get; }

    /// <summary>Slow work (making an image's sizes) runs in its own lane, so a backlog of it never
    /// holds up emails, notifications or page refreshes behind it.</summary>
    OutboxLane Lane => OutboxLane.Fast;

    Task HandleAsync(OutboxMessage message, CancellationToken ct);
}

/// <summary>The worker runs one dispatch loop per lane.</summary>
public enum OutboxLane
{
    /// <summary>Seconds or less: notifications, revalidation. Also messages that have no handler yet.</summary>
    Fast,

    /// <summary>Tens of seconds each: image processing.</summary>
    Slow,
}
