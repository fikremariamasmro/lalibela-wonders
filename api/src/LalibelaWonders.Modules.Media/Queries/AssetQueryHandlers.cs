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
    public async Task<IResult> ListAsync(Caller caller, string? search, string? tag, string? status, bool needsAlt, bool archived, string? cursor, int? limit, CancellationToken ct)
    {
        if (!caller.HasPermission(MediaPermissionCodes.AssetView)) return ApiResults.Forbidden();
        if (search?.Length > 100 || tag?.Length > 50) return ApiResults.Validation("Search values are limited to 100 characters.");
        if (!string.IsNullOrWhiteSpace(status) && !MediaStatus.All.Contains(status)) return ApiResults.Validation("The status is processing, ready or failed.");
        var take = Math.Clamp(limit ?? 40, 1, 100);

        var query = db.Assets.AsNoTracking().AsSplitQuery().Include(a => a.Texts).Include(a => a.Variants)
            .Where(a => archived ? a.ArchivedAtUtc != null : a.ArchivedAtUtc == null);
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
        if (cursor is not null)
        {
            if (!Guid.TryParse(cursor, out var before)) return ApiResults.Validation("That page cursor isn't valid.");
            query = query.Where(a => a.Id.CompareTo(before) < 0);
        }
        var rows = await query.OrderByDescending(a => a.Id).Take(take + 1).ToListAsync(ct);
        return ApiResults.Ok(new MediaPageResponse([.. rows.Take(take).Select(views.Summary)], rows.Count > take ? rows[take - 1].Id.ToString() : null));
    }

    public async Task<IResult> GetAsync(Caller caller, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(MediaPermissionCodes.AssetView)) return ApiResults.Forbidden();
        var asset = await db.Assets.AsNoTracking().AsSplitQuery().Include(a => a.Texts).Include(a => a.Variants).FirstOrDefaultAsync(a => a.Id == id, ct);
        return asset is null ? ApiResults.NotFound("That image doesn't exist.") : ApiResults.Ok(views.Full(asset));
    }

    public async Task<IResult> TagsAsync(Caller caller, CancellationToken ct)
    {
        if (!caller.HasPermission(MediaPermissionCodes.AssetView)) return ApiResults.Forbidden();
        var lists = await db.Assets.AsNoTracking().Where(a => a.ArchivedAtUtc == null).Select(a => a.Tags).ToListAsync(ct);
        return ApiResults.Ok(lists.SelectMany(t => t).GroupBy(t => t).Select(g => new MediaTagCount(g.Key, g.Count()))
            .OrderByDescending(t => t.Count).ThenBy(t => t.Tag, StringComparer.Ordinal).ToList());
    }
}
