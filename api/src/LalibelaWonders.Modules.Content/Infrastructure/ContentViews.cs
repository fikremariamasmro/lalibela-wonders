using System.Globalization;
using LalibelaWonders.Modules.Content.Contracts;
using LalibelaWonders.Modules.Content.Persistence.Entities;
using LalibelaWonders.Shared.Catalog;
using LalibelaWonders.Shared.Localization;
using LalibelaWonders.Shared.Media;

namespace LalibelaWonders.Modules.Content.Infrastructure;

/// <summary>Pages, settings and redirects as the admin sees them, and what stops a page being published.</summary>
internal sealed class ContentViews(ContentStore store, IMediaLookup media, ICatalogLookup catalog)
{
    public static string VersionOf(uint version) => version.ToString(CultureInfo.InvariantCulture);

    public static PageSummary Summary(Page p, IEnumerable<PageSlug> slugs) => new(
        p.Id, p.Site, p.Kind, p.Key, p.Status, p.Translations.GetValueOrDefault(Locales.Default)?.Title, p.Placement, p.SortOrder,
        Locales.Launch.ToDictionary(l => l, l => TextRules.StatusOf(p.Translations, l)),
        slugs.FirstOrDefault(s => s.PageId == p.Id && s.Locale == Locales.Default && s.IsCurrent)?.Value, p.UpdatedAtUtc);

    public async Task<PageDetail> DetailAsync(Page page, CancellationToken ct)
    {
        var slugs = await store.SlugsAsync([page.Id], ct);
        var links = await catalog.FindAsync([.. page.Links.Select(l => l.EntityId)], ct);
        var locales = Locales.Launch.ToDictionary(l => l, l => new LocaleState(
            TextRules.StatusOf(page.Translations, l),
            slugs.FirstOrDefault(s => s.Locale == l && s.IsCurrent)?.Value,
            [.. slugs.Where(s => s.Locale == l && !s.IsCurrent).Select(s => s.Value)],
            page.Translations.GetValueOrDefault(l)?.ReviewedAtUtc));
        return new PageDetail(
            page.Id, page.Site, page.Kind, page.Key, page.Status, page.CoverImageId, page.Placement, page.SortOrder, page.Translations, locales,
            [.. page.Faqs.OrderBy(f => f.Position).Select(f => new PageFaqDto(f.Id, f.Position, f.Translations))],
            [.. page.Links.OrderBy(l => l.Position).Select(l => new PageLinkDto(l.EntityType, l.EntityId,
                links.GetValueOrDefault(l.EntityId)?.Headings.GetValueOrDefault(Locales.Default), links.GetValueOrDefault(l.EntityId)?.Published == true))],
            await CheckAsync(page, links, ct), VersionOf(page.Version), page.PublishedAtUtc, page.UpdatedAtUtc);
    }

    /// <summary>What has to be true before a page goes live (docs/modules/content/domain-model.md#publishing).</summary>
    public async Task<PublishCheck> CheckAsync(Page page, IReadOnlyDictionary<Guid, CatalogLink>? links, CancellationToken ct)
    {
        var problems = new List<PublishProblem>();
        if (TextRules.StatusOf(page.Translations, Locales.Default) != TranslationStatus.Reviewed)
            problems.Add(new("english", "Mark the English texts reviewed."));
        if (page.Kind == PageKinds.Guide)
        {
            var cover = page.CoverImageId is { } id ? (await media.FindAsync([id], ct)).GetValueOrDefault(id) : null;
            if (cover is null) problems.Add(new("cover", "Choose a cover photo."));
            else if (!cover.HasAlt) problems.Add(new("cover", "The cover photo needs English alt text."));
            links ??= await catalog.FindAsync([.. page.Links.Select(l => l.EntityId)], ct);
            if (!page.Links.Any(l => links.GetValueOrDefault(l.EntityId)?.Published == true))
                problems.Add(new("links", "Link at least one published tour or destination the guide leads to."));
        }
        return new PublishCheck(problems.Count == 0, problems);
    }

    public static SettingsDto Settings(SiteSettings s) => new(
        s.Site, s.BusinessName, s.LegalName, s.Phone, s.WhatsApp, s.Email, s.Street, s.Town, s.Region, s.Country, s.PostalCode,
        s.Latitude, s.Longitude, s.OpeningHours, s.Social, s.Translations, VersionOf(s.Version), s.UpdatedAtUtc);

    public static RedirectDto Redirect(Redirect r) => new(r.Id, r.Site, r.FromPath, r.To, r.StatusCode, r.Source, r.Note, VersionOf(r.Version), r.UpdatedAtUtc);
}
