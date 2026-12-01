using LalibelaWonders.Modules.Content.Contracts;
using LalibelaWonders.Modules.Content.Infrastructure;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Localization;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Content.Queries;

/// <summary>What the three public sites read: anonymous, read-only (docs/modules/content/api-reference.md#public).</summary>
internal sealed class PublicContentQueryHandlers(ContentStore store, PublicContent content)
{
    private static (string? Site, string Locale, IResult? Problem) Args(string? site, string? locale)
    {
        if (!ContentSites.IsSite(site)) return (null, Locales.Default, ApiResults.Validation("The site is travel, shop or news."));
        var l = Locales.IsLaunch(locale) ? locale! : Locales.Default;
        return (site, l, null);
    }

    public async Task<IResult> PagesAsync(string? site, string? locale, CancellationToken ct)
    {
        var (s, l, problem) = Args(site, locale);
        if (problem is not null) return problem;
        var pages = await content.PublishedAsync(s!, ct);
        var slugs = await store.SlugsAsync([.. pages.Select(p => p.Id)], ct);
        var items = pages.Select(p =>
        {
            var shown = PublicContent.Shown(p, l, drafts: false);
            var texts = p.Translations.GetValueOrDefault(shown);
            var slug = slugs.FirstOrDefault(x => x.PageId == p.Id && x.Locale == shown && x.IsCurrent)?.Value;
            return texts?.Title is null || slug is null ? null : new PublicPageSummary(p.Id, p.Kind, p.Key, texts.Title, slug, texts.Summary, p.Placement, p.SortOrder);
        }).OfType<PublicPageSummary>().ToList();
        return ApiResults.Ok(new PublicPages(l, items));
    }

    public async Task<IResult> PageAsync(string slug, string? site, string? locale, CancellationToken ct)
    {
        var (s, l, problem) = Args(site, locale);
        if (problem is not null) return problem;
        var value = slug.ToLowerInvariant();
        var row = await store.Db.PageSlugs.AsNoTracking().FirstOrDefaultAsync(x => x.Site == s && x.Locale == l && x.Value == value, ct);
        // A page not yet written in this language answers at its English address, in English, as the lists link it.
        if (row is null && l != Locales.Default)
        {
            var english = await store.Db.PageSlugs.AsNoTracking().FirstOrDefaultAsync(x => x.Site == s && x.Locale == Locales.Default && x.Value == value && x.IsCurrent, ct);
            if (english is not null && !await store.Db.PageSlugs.AnyAsync(x => x.PageId == english.PageId && x.Locale == l && x.IsCurrent, ct)) row = english;
        }
        if (row is null) return ApiResults.NotFound("No page has that address.");
        var page = await store.FindAsync(s!, row.PageId, tracking: false, ct);
        if (page is null || page.Status == PageStatus.Draft) return ApiResults.NotFound("No page has that address.");
        if (page.Status == PageStatus.Archived) return ApiResults.Ok(new PublicPageMoved(null));
        if (!row.IsCurrent)
        {
            var current = (await store.SlugsAsync([page.Id], ct)).FirstOrDefault(x => x.Locale == l && x.IsCurrent)?.Value;
            return ApiResults.Ok(new PublicPageMoved(current));
        }
        return ApiResults.Ok(await content.ViewAsync(page, l, drafts: false, ct));
    }

    public async Task<IResult> SettingsAsync(string? site, string? locale, CancellationToken ct)
    {
        var (s, l, problem) = Args(site, locale);
        if (problem is not null) return problem;
        var x = await store.Db.SiteSettings.AsNoTracking().FirstOrDefaultAsync(r => r.Site == s, ct);
        if (x is null) return ApiResults.NotFound("That site has no settings.");
        var texts = x.Translations.GetValueOrDefault(l) ?? x.Translations.GetValueOrDefault(Locales.Default);
        return ApiResults.Ok(new PublicSettings(x.Site, l, x.BusinessName, x.LegalName, x.Phone, x.WhatsApp, x.Email, x.Street, x.Town, x.Region,
            x.Country, x.PostalCode, x.Latitude, x.Longitude, x.OpeningHours, x.Social, texts?.Tagline, texts?.HoursNote));
    }

    public async Task<IResult> ResolveAsync(string? site, string? path, CancellationToken ct)
    {
        if (!ContentSites.IsSite(site)) return ApiResults.Validation("The site is travel, shop or news.");
        var normalized = RedirectRules.Normalize(path);
        if (normalized is null) return ApiResults.NotFound("No redirect.");
        var redirect = await store.Db.Redirects.AsNoTracking().FirstOrDefaultAsync(r => r.Site == site && r.FromPath == normalized, ct);
        return redirect is null ? ApiResults.NotFound("No redirect.") : ApiResults.Ok(new ResolvedRedirect(redirect.To, redirect.StatusCode));
    }
}
