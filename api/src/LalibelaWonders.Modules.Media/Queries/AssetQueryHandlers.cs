using LalibelaWonders.Modules.Media.Contracts;
using LalibelaWonders.Modules.Media.Infrastructure;
using LalibelaWonders.Modules.Media.Persistence;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Localization;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Media.Queries;

/// <summary>The library, one asset, and the tags in use. Need <see cref="MediaPermissionCodes.AssetView"/>.</summary>
internal sealed class AssetQueryHandlers(MediaDbContext db, AssetViews views)
{
    public async Task<IResult> ListAsync(Caller caller, string? search, string? tag, string? status, bool needsAlt, bool archived, string? cursor, int? limit, CancellationToken ct,
        int? page = null, int? pageSize = null, string? sort = null, string? scope = null)
    {
        if (!caller.HasPermission(MediaPermissionCodes.AssetView)) return ApiResults.Forbidden();
        if (search?.Length > 100 || tag?.Length > 50) return ApiResults.Validation("Search values are limited to 100 characters.");
        if (!string.IsNullOrWhiteSpace(status) && !MediaStatus.All.Contains(status)) return ApiResults.Validation("The status is processing, ready or failed.");
        if (!string.IsNullOrWhiteSpace(scope) && !MediaScope.All.Contains(scope)) return ApiResults.Validation("The business is travel, shop or news.");
        var take = Math.Clamp(limit ?? 40, 1, 100);

        var query = db.Assets.AsNoTracking().AsSplitQuery().Include(a => a.Texts).Include(a => a.Variants)
            .Where(a => archived ? a.ArchivedAtUtc != null : a.ArchivedAtUtc == null);
        if (!string.IsNullOrWhiteSpace(scope)) query = query.Where(a => a.Scope == scope);
        if (!string.IsNullOrWhiteSpace(search))
        {
            // Case-insensitive LIKE with the wildcards escaped; portable EF functions keep the module provider-agnostic.
            var pattern = $"%{search.Trim().ToLowerInvariant().Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_")}%";
            query = query.Where(a => EF.Functions.Like(a.OriginalName.ToLower(), pattern, "\\")
                || a.Texts.Any(t => EF.Functions.Like((t.Alt ?? "").ToLower(), pattern, "\\") || EF.Functions.Like((t.Caption ?? "").ToLower(), pattern, "\\")));
        }
        if (!string.IsNullOrWhiteSpace(tag)) { var t = tag.Trim().ToLowerInvariant(); query = query.Where(a => a.Tags.Contains(t)); }
        if (!string.IsNullOrWhiteSpace(status)) query = query.Where(a => a.Status == status);
        if (needsAlt) query = query.Where(a => !a.Texts.Any(t => t.Locale == Locales.Default && t.Alt != null && t.Alt != ""));
        if (!string.IsNullOrWhiteSpace(sort) && sort is not ("newest" or "oldest" or "name")) return ApiResults.Validation("The sort is newest, oldest or name.");
        var total = await query.CountAsync(ct);

        // Numbered pages (the admin's library table): any page, in the order asked for, with the total.
        if (page is not null)
        {
            var size = Math.Clamp(pageSize ?? 25, 1, 100);
            var number = Math.Max(1, page.Value);
            var ordered = sort switch
            {
                "oldest" => query.OrderBy(a => a.Id),
                "name" => query.OrderBy(a => a.OriginalName).ThenByDescending(a => a.Id),
                _ => query.OrderByDescending(a => a.Id),
            };
            var pageRows = await ordered.Skip((number - 1) * size).Take(size).ToListAsync(ct);
            return ApiResults.Ok(new MediaPageResponse([.. pageRows.Select(views.Summary)], null, total));
        }

        if (cursor is not null)
        {
            if (!Guid.TryParse(cursor, out var before)) return ApiResults.Validation("That page cursor isn't valid.");
            query = query.Where(a => a.Id.CompareTo(before) < 0);
        }
        var rows = await query.OrderByDescending(a => a.Id).Take(take + 1).ToListAsync(ct);
        return ApiResults.Ok(new MediaPageResponse([.. rows.Take(take).Select(views.Summary)], rows.Count > take ? rows[take - 1].Id.ToString() : null, total));
    }

    public async Task<IResult> GetAsync(Caller caller, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(MediaPermissionCodes.AssetView)) return ApiResults.Forbidden();
        var asset = await db.Assets.AsNoTracking().AsSplitQuery().Include(a => a.Texts).Include(a => a.Variants).FirstOrDefaultAsync(a => a.Id == id, ct);
        return asset is null ? ApiResults.NotFound("That image doesn't exist.") : ApiResults.Ok(views.Full(asset));
    }

    public async Task<IResult> TagsAsync(Caller caller, string? scope, CancellationToken ct)
    {
        if (!caller.HasPermission(MediaPermissionCodes.AssetView)) return ApiResults.Forbidden();
        var lists = await db.Assets.AsNoTracking().Where(a => a.ArchivedAtUtc == null && (scope == null || a.Scope == scope)).Select(a => a.Tags).ToListAsync(ct);
        return ApiResults.Ok(lists.SelectMany(t => t).GroupBy(t => t).Select(g => new MediaTagCount(g.Key, g.Count()))
            .OrderByDescending(t => t.Count).ThenBy(t => t.Tag, StringComparer.Ordinal).ToList());
    }
}
