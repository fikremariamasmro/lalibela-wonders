using LalibelaWonders.Modules.Audit.Contracts;
using LalibelaWonders.Modules.Audit.Infrastructure;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Audit.Queries;

/// <summary>The audit log search and the action catalogue. Both need <see cref="AuditPermissionCodes.LogView"/>.</summary>
internal sealed class AuditQueryHandlers(AuditSearch search, ActionCatalog catalog)
{
    public async Task<IResult> SearchAsync(Caller caller, AuditFilter filter, string? cursor, int? limit, CancellationToken ct)
    {
        if (!caller.HasPermission(AuditPermissionCodes.LogView)) return ApiResults.Forbidden();
        if (AuditSearch.Problem(filter) is { } problem) return ApiResults.Validation(problem);
        var take = Math.Clamp(limit ?? 50, 1, 100);
        var query = search.Query(filter);
        if (cursor is not null)
        {
            if (!Guid.TryParse(cursor, out var before)) return ApiResults.Validation("That page cursor isn't valid.");
            query = query.Where(x => x.Id.CompareTo(before) < 0);
        }
        var rows = await query.Take(take + 1).ToListAsync(ct);
        var items = await search.ToResponsesAsync([.. rows.Take(take)], ct);
        return ApiResults.Ok(new AuditPageResponse(items, rows.Count > take ? rows[take - 1].Id.ToString() : null));
    }

    public IResult Actions(Caller caller)
    {
        if (!caller.HasPermission(AuditPermissionCodes.LogView)) return ApiResults.Forbidden();
        return ApiResults.Ok(catalog.All
            .Select(a => new AuditActionResponse(a.Code, ActionCatalog.ModuleOf(a.Code), a.Description, ActionCatalog.Word(a.Outcome)))
            .ToList());
    }
}
