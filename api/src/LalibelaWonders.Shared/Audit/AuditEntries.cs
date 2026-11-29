using System.Text.Json;
using LalibelaWonders.Shared.Observability;

namespace LalibelaWonders.Shared.Audit;

public static class AuditEntries
{
    private static readonly JsonSerializerOptions DetailsJson = new(JsonSerializerDefaults.Web);

    /// <summary>An audit row's details as JSON (camelCase), from ids, codes and before/after values. Never personal data.</summary>
    public static string Details(object value) => JsonSerializer.Serialize(value, DetailsJson);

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
