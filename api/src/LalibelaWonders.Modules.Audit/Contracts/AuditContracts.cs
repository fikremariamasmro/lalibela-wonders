using System.Text.Json;

namespace LalibelaWonders.Modules.Audit.Contracts;

/// <summary>What to look for (docs/modules/audit/api-reference.md). Every field is optional.
/// <see cref="Action"/> is a whole code or a prefix ending in "."; <see cref="Actor"/> is a staff
/// user id or "system".</summary>
public sealed record AuditFilter(
    DateTimeOffset? From = null,
    DateTimeOffset? To = null,
    string? Action = null,
    string? Outcome = null,
    string? Actor = null,
    string? EntityType = null,
    string? EntityId = null,
    string? CorrelationId = null);

public sealed record AuditActorResponse(Guid Id, string? Name, string? Email);

public sealed record AuditEntryResponse(
    Guid Id,
    DateTimeOffset CreatedAtUtc,
    string Action,
    string Module,
    string Description,
    string Outcome,
    AuditActorResponse? Actor,
    string EntityType,
    string EntityId,
    JsonElement? Details,
    string? CorrelationId,
    string? IpAddress);

public sealed record AuditPageResponse(IReadOnlyList<AuditEntryResponse> Items, string? NextCursor);

public sealed record AuditActionResponse(string Code, string Module, string Description, string Outcome);
