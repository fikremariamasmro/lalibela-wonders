namespace LalibelaWonders.Modules.Notifications.Persistence.Entities;

public static class DeliveryStatus
{
    public const string Pending = "pending";
    public const string Sent = "sent";
    public const string Failed = "failed";
    public const string Skipped = "skipped";
}

/// <summary>One message to one recipient on one channel (docs/modules/notifications/data-model.md).</summary>
public sealed class Delivery
{
    public Guid Id { get; set; }
    public Guid RequestId { get; set; }
    public string Event { get; set; } = "";
    public string Channel { get; set; } = "";
    public Guid? UserId { get; set; }

    /// <summary>The email address; for push, the subscription id.</summary>
    public string Address { get; set; } = "";
    public string Locale { get; set; } = "en";
    public string? Subject { get; set; }
    public string TextBody { get; set; } = "";
    public string? HtmlBody { get; set; }
    public string? Link { get; set; }
    public string Status { get; set; } = DeliveryStatus.Pending;
    public int Attempts { get; set; }
    public DateTimeOffset NextAttemptAtUtc { get; set; }
    public string? LastResult { get; set; }
    public string? Sender { get; set; }
    public string? CorrelationId { get; set; }
    public bool Sensitive { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset? SentAtUtc { get; set; }
}

public sealed class InboxItem
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid RequestId { get; set; }
    public string Event { get; set; } = "";
    public string Title { get; set; } = "";
    public string Body { get; set; } = "";
    public string? Link { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset? ReadAtUtc { get; set; }
}

public sealed class Preference
{
    public Guid UserId { get; set; }
    public string Event { get; set; } = "";
    public string Channel { get; set; } = "";
    public bool Enabled { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
}
