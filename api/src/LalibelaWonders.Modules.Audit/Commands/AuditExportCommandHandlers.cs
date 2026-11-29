using System.Globalization;
using LalibelaWonders.Modules.Audit.Contracts;
using LalibelaWonders.Modules.Audit.Infrastructure;
using LalibelaWonders.Modules.Audit.Persistence;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Audit.Commands;

/// <summary>A search as CSV. Taking the log out of the platform is itself audited, so this is a command.</summary>
internal sealed class AuditExportCommandHandlers(AuditDbContext db, AuditSearch search, TimeProvider clock)
{
    public const int MaxRows = 10_000;

    private static readonly string[] Header =
        ["Time (UTC)", "Who", "Outcome", "Action", "Description", "Record type", "Record id", "Details", "Request id", "IP address"];

    public async Task<IResult> ExportAsync(Caller caller, AuditFilter? filter, CancellationToken ct)
    {
        if (!caller.HasPermission(AuditPermissionCodes.LogExport)) return ApiResults.Forbidden();
        filter ??= new AuditFilter();
        if (AuditSearch.Problem(filter) is { } problem) return ApiResults.Validation(problem);

        var query = search.Query(filter);
        var rows = await query.Take(MaxRows + 1).ToListAsync(ct);
        if (rows.Count > MaxRows)
            return ApiResults.Validation($"An export is limited to {MaxRows:N0} rows. Narrow the period or the filters.");
        var entries = await search.ToResponsesAsync(rows, ct);

        db.Audit(caller.UserId, AuditAuditActions.LogExported, "audit_log", "export",
            AuditEntries.Details(new { rows = entries.Count, filter = Describe(filter) }));
        await db.SaveChangesAsync(ct);

        var file = Csv.Write(Header, entries.Select(e => (IReadOnlyList<string?>)
        [
            e.CreatedAtUtc.UtcDateTime.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
            e.Actor is null ? "System" : e.Actor.Email ?? e.Actor.Id.ToString(),
            e.Outcome, e.Action, e.Description, e.EntityType, e.EntityId,
            e.Details?.GetRawText(), e.CorrelationId, e.IpAddress,
        ]));
        return Results.File(file, "text/csv; charset=utf-8", $"lalibela-wonders-audit-{clock.GetUtcNow():yyyyMMdd-HHmmss}.csv");
    }

    private static Dictionary<string, string> Describe(AuditFilter f)
    {
        var parts = new Dictionary<string, string?>
        {
            ["from"] = f.From?.ToString("O", CultureInfo.InvariantCulture),
            ["to"] = f.To?.ToString("O", CultureInfo.InvariantCulture),
            ["action"] = f.Action, ["outcome"] = f.Outcome, ["actor"] = f.Actor,
            ["entityType"] = f.EntityType, ["entityId"] = f.EntityId, ["correlationId"] = f.CorrelationId,
        };
        return parts.Where(p => !string.IsNullOrWhiteSpace(p.Value)).ToDictionary(p => p.Key, p => p.Value!.Trim());
    }
}
