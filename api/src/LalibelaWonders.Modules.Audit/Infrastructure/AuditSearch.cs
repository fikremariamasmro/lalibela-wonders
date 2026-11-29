using System.Text.Json;
using LalibelaWonders.Modules.Audit.Contracts;
using LalibelaWonders.Modules.Audit.Persistence;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Audit.Infrastructure;

/// <summary>The search shared by the log and the export, and the words and names shown beside each row.</summary>
internal sealed class AuditSearch(AuditDbContext db, ActionCatalog catalog, IStaffNames staff)
{
    public const int MaxFieldLength = 100;
    public const string SystemActor = "system";

    /// <summary>Why a filter can't run, or null.</summary>
    public static string? Problem(AuditFilter filter)
    {
        if (filter.From is { } from && filter.To is { } to && from > to) return "The start of the period is after its end.";
        if (Trimmed(filter.Outcome) is { } outcome && !TryOutcome(outcome, out _)) return "The outcome is success, change, warning or critical.";
        if (Trimmed(filter.Actor) is { } actor && actor != SystemActor && !Guid.TryParse(actor, out _)) return "Choose a staff member, or system.";
        foreach (var value in new[] { filter.Action, filter.Actor, filter.EntityType, filter.EntityId, filter.CorrelationId })
            if (value?.Length > MaxFieldLength) return $"Search values are limited to {MaxFieldLength} characters.";
        return null;
    }

    /// <summary>The matching rows, newest first. Call <see cref="Problem"/> first.</summary>
    public IQueryable<AuditLog> Query(AuditFilter filter)
    {
        var query = db.AuditLogs.AsNoTracking();
        if (filter.From is { } from) query = query.Where(x => x.CreatedAtUtc >= from);
        if (filter.To is { } to) query = query.Where(x => x.CreatedAtUtc <= to);
        if (Trimmed(filter.Action) is { } action)
            query = action.EndsWith('.') ? query.Where(x => x.Action.StartsWith(action)) : query.Where(x => x.Action == action);
        if (Trimmed(filter.Outcome) is { } word && TryOutcome(word, out var outcome))
        {
            var codes = catalog.CodesWith(outcome).ToList();
            if (outcome == AuditOutcome.Change)
            {
                // An undeclared code reads as an ordinary change, so the filter finds it there too.
                var declared = catalog.Codes.ToList();
                query = query.Where(x => codes.Contains(x.Action) || !declared.Contains(x.Action));
            }
            else
            {
                query = query.Where(x => codes.Contains(x.Action));
            }
        }
        if (Trimmed(filter.Actor) is { } actor)
        {
            if (actor == SystemActor) query = query.Where(x => x.ActorUserId == null);
            else if (Guid.TryParse(actor, out var actorId)) query = query.Where(x => x.ActorUserId == actorId);
        }
        if (Trimmed(filter.EntityType) is { } entityType) query = query.Where(x => x.EntityType == entityType);
        if (Trimmed(filter.EntityId) is { } entityId) query = query.Where(x => x.EntityId == entityId);
        if (Trimmed(filter.CorrelationId) is { } correlationId) query = query.Where(x => x.CorrelationId == correlationId);
        return query.OrderByDescending(x => x.Id);
    }

    public async Task<List<AuditEntryResponse>> ToResponsesAsync(IReadOnlyList<AuditLog> rows, CancellationToken ct)
    {
        var actorIds = rows.Where(x => x.ActorUserId is not null).Select(x => x.ActorUserId!.Value).Distinct().ToList();
        var names = await staff.FindAsync(actorIds, ct);
        return [.. rows.Select(x =>
        {
            var action = catalog.Describe(x.Action);
            AuditActorResponse? actor = x.ActorUserId is { } id
                ? names.TryGetValue(id, out var name) ? new AuditActorResponse(id, name.Name, name.Email) : new AuditActorResponse(id, null, null)
                : null;
            return new AuditEntryResponse(x.Id, x.CreatedAtUtc, x.Action, ActionCatalog.ModuleOf(x.Action), action.Description, ActionCatalog.Word(action.Outcome),
                actor, x.EntityType, x.EntityId, ParseDetails(x.Details), x.CorrelationId, x.IpAddress);
        })];
    }

    private static JsonElement? ParseDetails(string? details)
    {
        if (string.IsNullOrWhiteSpace(details)) return null;
        try
        {
            using var document = JsonDocument.Parse(details);
            return document.RootElement.Clone();
        }
        catch (JsonException)
        {
            return JsonSerializer.SerializeToElement(details);
        }
    }

    private static bool TryOutcome(string word, out AuditOutcome outcome) =>
        Enum.TryParse(word, ignoreCase: true, out outcome) && Enum.IsDefined(outcome) && !int.TryParse(word, out _);

    private static string? Trimmed(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
