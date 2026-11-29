using LalibelaWonders.Shared.Observability;

namespace LalibelaWonders.Shared.Audit;

public static class AuditEntries
{
    /// <summary>Builds an audit row stamped with the current correlation ID and client IP.</summary>
    public static AuditLog Create(Guid? actorUserId, string action, string entityType, string entityId, string? details = null) => new()
    {
        Id = Guid.CreateVersion7(),
        ActorUserId = actorUserId,
        Action = action,
        EntityType = entityType,
        EntityId = entityId,
        Details = details,
        CorrelationId = Correlation.Current,
        IpAddress = RequestOrigin.ClientIp,
        CreatedAtUtc = DateTimeOffset.UtcNow,
    };
}
