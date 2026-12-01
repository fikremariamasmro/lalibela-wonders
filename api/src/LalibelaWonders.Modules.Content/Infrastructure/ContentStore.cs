using System.Globalization;
using LalibelaWonders.Modules.Content.Persistence;
using LalibelaWonders.Modules.Content.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Content.Infrastructure;

/// <summary>Loading pages, their addresses, and staging the cache tags a change touches.</summary>
internal sealed class ContentStore(ContentDbContext db, TimeProvider clock)
{
    public ContentDbContext Db => db;
    public DateTimeOffset Now => clock.GetUtcNow();

    public const string NotFound = "That page doesn't exist.";
    public const string Stale = "Someone else changed this page. Reload it and make your change again.";

    public Task<Page?> FindAsync(string site, Guid id, bool tracking, CancellationToken ct)
    {
        var q = db.Pages.AsSplitQuery().Include(p => p.Faqs).Include(p => p.Links).Where(p => p.Id == id && p.Site == site);
        return (tracking ? q : q.AsNoTracking()).FirstOrDefaultAsync(ct);
    }

    /// <summary>A page by id whatever its site, for routes that name only the id; the caller checks the site it was given.</summary>
    public Task<Page?> FindAnySiteAsync(Guid id, bool tracking, CancellationToken ct)
    {
        var q = db.Pages.AsSplitQuery().Include(p => p.Faqs).Include(p => p.Links).Where(p => p.Id == id);
        return (tracking ? q : q.AsNoTracking()).FirstOrDefaultAsync(ct);
    }

    /// <summary>Refuses a change to an archived page or one made from a stale version.</summary>
    public static IResult? Guard(Page page, string? version)
    {
        if (page.Status == PageStatus.Archived) return ApiResults.Conflict("This page is archived. Restore it before changing it.");
        if (!uint.TryParse(version, NumberStyles.None, CultureInfo.InvariantCulture, out var v)) return ApiResults.Validation("The version is missing.");
        return v != page.Version ? ApiResults.Conflict(Stale) : null;
    }

    public Task<List<PageSlug>> SlugsAsync(IReadOnlyCollection<Guid> pageIds, CancellationToken ct) =>
        db.PageSlugs.AsNoTracking().Where(s => pageIds.Contains(s.PageId)).OrderByDescending(s => s.CreatedAtUtc).ToListAsync(ct);

    /// <summary>A free address for <paramref name="text"/> on the site: the folded text, or it with -2, -3… appended.</summary>
    public async Task<string> FreeSlugAsync(string site, string locale, string? text, Guid? owner, CancellationToken ct)
    {
        var stem = SlugRules.From(text);
        if (SlugRules.Reserved.Contains(stem)) stem += "-1";
        var taken = await db.PageSlugs.AsNoTracking()
            .Where(s => s.Site == site && s.Locale == locale && (s.Value == stem || s.Value.StartsWith(stem + "-")) && s.PageId != owner)
            .Select(s => s.Value).ToListAsync(ct);
        if (!taken.Contains(stem)) return stem;
        for (var n = 2; ; n++)
            if (!taken.Contains($"{stem}-{n}")) return $"{stem}-{n}";
    }

    /// <summary>Makes <paramref name="value"/> the page's address in the locale. A published page keeps its old address
    /// as a former one (it redirects); a never-published one just changes.</summary>
    public async Task<(string? Problem, bool Changed)> SetSlugAsync(Guid? actor, Page page, string locale, string value, CancellationToken ct)
    {
        if (SlugRules.Problem(value) is { } problem) return (problem, false);
        var rows = await db.PageSlugs.Where(s => s.Site == page.Site && s.Locale == locale && (s.PageId == page.Id || s.Value == value)).ToListAsync(ct);
        if (rows.Any(s => s.Value == value && s.PageId != page.Id)) return ($"Another page of this site uses or used the address \"{value}\". Choose another.", false);
        var current = rows.FirstOrDefault(s => s.PageId == page.Id && s.IsCurrent);
        if (current?.Value == value) return (null, false);
        if (rows.FirstOrDefault(s => s.PageId == page.Id && s.Value == value) is { } former) db.PageSlugs.Remove(former);
        if (current is not null)
        {
            if (page.PublishedAtUtc is null) db.PageSlugs.Remove(current);
            else current.IsCurrent = false;
        }
        db.PageSlugs.Add(new PageSlug { Id = Guid.CreateVersion7(), PageId = page.Id, Site = page.Site, Locale = locale, Value = value, IsCurrent = true, CreatedAtUtc = Now });
        if (current is not null && page.PublishedAtUtc is not null)
            db.Audit(actor, ContentAuditActions.PageSlugChanged, "content_page", page.Id.ToString(), AuditEntries.Details(new { locale, from = current.Value, to = value }));
        return (null, true);
    }

    // ---- Revalidation ----------------------------------------------------------------------------

    public void PageChanged(Page page) => Stage(page.Site, $"pages:{page.Site}", $"page:{page.Id}", "sitemap");
    public void SettingsChanged(string site) => Stage(site, $"settings:{site}");
    public void RedirectsChanged(string site) => Stage(site, $"redirects:{site}");

    private void Stage(string site, params string[] tags) =>
        db.Stage(ContentMessages.Changed, AuditEntries.Details(new { site, tags }));
}
