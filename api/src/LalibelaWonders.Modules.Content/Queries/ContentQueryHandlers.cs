using LalibelaWonders.Modules.Content.Contracts;
using LalibelaWonders.Modules.Content.Infrastructure;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Localization;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Content.Queries;

/// <summary>Pages, settings and redirects for the admin. Need <see cref="ContentPermissionCodes.View"/>.</summary>
internal sealed class ContentQueryHandlers(ContentStore store, ContentViews views, PublicContent site)
{
    public async Task<IResult> PagesAsync(Caller caller, string? siteCode, string? kind, string? status, string? search, CancellationToken ct)
    {
        if (!caller.HasPermission(ContentPermissionCodes.View)) return ApiResults.Forbidden();
        if (!ContentSites.IsSite(siteCode)) return ApiResults.Validation("The site is travel, shop or news.");
        var q = store.Db.Pages.AsNoTracking().Where(p => p.Site == siteCode);
        if (!string.IsNullOrWhiteSpace(kind)) q = q.Where(p => p.Kind == kind);
        q = string.IsNullOrWhiteSpace(status) ? q.Where(p => p.Status != PageStatus.Archived) : q.Where(p => p.Status == status);
        var pages = await q.OrderBy(p => p.SortOrder).ThenByDescending(p => p.UpdatedAtUtc).ToListAsync(ct);
        if (TextRules.Blank(search) is { } s)
            pages = [.. pages.Where(p => p.Translations.Values.Any(t => t.Title?.Contains(s, StringComparison.OrdinalIgnoreCase) == true) || p.Key?.Contains(s, StringComparison.OrdinalIgnoreCase) == true)];
        var slugs = await store.SlugsAsync([.. pages.Select(p => p.Id)], ct);
        return ApiResults.Ok(pages.Select(p => ContentViews.Summary(p, slugs)).ToList());
    }

    public async Task<IResult> PageAsync(Caller caller, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(ContentPermissionCodes.View)) return ApiResults.Forbidden();
        var page = await store.FindAnySiteAsync(id, tracking: false, ct);
        return page is null ? ApiResults.NotFound(ContentStore.NotFound) : ApiResults.Ok(await views.DetailAsync(page, ct));
    }

    /// <summary>The page as its site would show it in <paramref name="locale"/>, drafts included.</summary>
    public async Task<IResult> PreviewAsync(Caller caller, Guid id, string locale, CancellationToken ct)
    {
        if (!caller.HasPermission(ContentPermissionCodes.View)) return ApiResults.Forbidden();
        if (!Locales.IsLaunch(locale)) return ApiResults.Validation($"Pages are written in {string.Join(", ", Locales.Launch)}.");
        var page = await store.FindAnySiteAsync(id, tracking: false, ct);
        return page is null ? ApiResults.NotFound(ContentStore.NotFound) : ApiResults.Ok(await site.ViewAsync(page, locale, drafts: true, ct));
    }

    public async Task<IResult> SettingsAsync(Caller caller, string siteCode, CancellationToken ct)
    {
        if (!caller.HasPermission(ContentPermissionCodes.View)) return ApiResults.Forbidden();
        var settings = await store.Db.SiteSettings.AsNoTracking().FirstOrDefaultAsync(s => s.Site == siteCode, ct);
        return settings is null ? ApiResults.NotFound("That site doesn't exist.") : ApiResults.Ok(ContentViews.Settings(settings));
    }

    public async Task<IResult> RedirectsAsync(Caller caller, string? siteCode, string? search, int? page, int? pageSize, CancellationToken ct)
    {
        if (!caller.HasPermission(ContentPermissionCodes.View)) return ApiResults.Forbidden();
        if (!ContentSites.IsSite(siteCode)) return ApiResults.Validation("The site is travel, shop or news.");
        if (search?.Length > 100) return ApiResults.Validation("Search is limited to 100 characters.");
        var q = store.Db.Redirects.AsNoTracking().Where(r => r.Site == siteCode);
        if (TextRules.Blank(search)?.ToLowerInvariant() is { } s)
        {
            var pattern = $"%{s.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_")}%";
            q = q.Where(r => EF.Functions.Like(r.FromPath, pattern, "\\") || EF.Functions.Like(r.To.ToLower(), pattern, "\\"));
        }
        var total = await q.CountAsync(ct);
        var size = Math.Clamp(pageSize ?? 25, 1, 100);
        var number = Math.Max(1, page ?? 1);
        var rows = await q.OrderBy(r => r.FromPath).Skip((number - 1) * size).Take(size).ToListAsync(ct);
        return ApiResults.Ok(new RedirectPage([.. rows.Select(ContentViews.Redirect)], total));
    }
}
