namespace LalibelaWonders.Shared.Audit;

/// <summary>One audited change. Append-only: a database trigger refuses UPDATE and DELETE on the
/// table (see the API host's migrations), so history can't be rewritten even by the application.</summary>
public sealed class AuditLog
{
    public Guid Id { get; set; }

    /// <summary>The staff user who made the change; empty for the system, the worker or an anonymous public request.</summary>
    public Guid? ActorUserId { get; set; }

    /// <summary>A stable code such as <c>catalog.tour.published</c>.</summary>
    public string Action { get; set; } = string.Empty;
    public string EntityType { get; set; } = string.Empty;
    public string EntityId { get; set; } = string.Empty;

    /// <summary>JSON describing what changed, personal data masked.</summary>
    public string? Details { get; set; }
    public string? CorrelationId { get; set; }
    public string? IpAddress { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
}
