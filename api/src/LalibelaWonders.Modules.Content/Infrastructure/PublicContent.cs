using LalibelaWonders.Modules.Content.Contracts;
using LalibelaWonders.Modules.Content.Persistence.Entities;
using LalibelaWonders.Shared.Catalog;
using LalibelaWonders.Shared.Localization;
using LalibelaWonders.Shared.Media;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Content.Infrastructure;

/// <summary>Pages as a site shows them: reviewed locales only (English is the fallback), published links only.</summary>
internal sealed class PublicContent(ContentStore store, IMediaLookup media, ICatalogLookup catalog)
{
    public static bool Shows(Page page, string locale) => TextRules.StatusOf(page.Translations, locale) == TranslationStatus.Reviewed;

    /// <summary>The locale a page is shown in: the one asked for when reviewed, else English.</summary>
    public static string Shown(Page page, string locale, bool drafts) =>
        drafts && page.Translations.ContainsKey(locale) || Shows(page, locale) ? locale : Locales.Default;

    public async Task<PublicPage> ViewAsync(Page page, string locale, bool drafts, CancellationToken ct)
    {
        var shown = Shown(page, locale, drafts);
        var texts = page.Translations.GetValueOrDefault(shown) ?? new Texts();
        var slugs = await store.SlugsAsync([page.Id], ct);
        var cover = page.CoverImageId is { } id ? (await media.FindAsync([id], ct)).GetValueOrDefault(id) : null;
        var links = await catalog.FindAsync([.. page.Links.Select(l => l.EntityId)], ct);
        var faqs = page.Faqs.OrderBy(f => f.Position)
            .Select(f => f.Translations.GetValueOrDefault(shown) ?? f.Translations.GetValueOrDefault(Locales.Default))
            .Where(t => t?.Question is not null && t.Answer is not null).Select(t => new PublicFaq(t!.Question!, t.Answer!)).ToList();
        var linked = page.Links.OrderBy(l => l.Position).Select(l => links.GetValueOrDefault(l.EntityId)).OfType<CatalogLink>()
            .Where(l => drafts || l.Published)
            .Select(l =>
            {
                var at = l.Headings.ContainsKey(shown) ? shown : Locales.Default;
                return l.Headings.TryGetValue(at, out var heading) && l.Slugs.TryGetValue(at, out var slug) ? new PublicLink(l.Type, heading, slug) : null;
            })
            .OfType<PublicLink>().ToList();
        var alternates = slugs.Where(s => s.IsCurrent && (drafts || Shows(page, s.Locale))).ToDictionary(s => s.Locale, s => s.Value);
        return new PublicPage(page.Id, page.Site, page.Kind, page.Key, shown, texts.Title ?? "", texts.Summary, texts.Answer, texts.Body,
            texts.SeoTitle, texts.SeoDescription, texts.ReviewedAtUtc, cover, faqs, linked, alternates);
    }

    public Task<List<Page>> PublishedAsync(string site, CancellationToken ct) =>
        store.Db.Pages.AsNoTracking().AsSplitQuery().Include(p => p.Faqs).Include(p => p.Links)
            .Where(p => p.Site == site && p.Status == PageStatus.Published).OrderBy(p => p.SortOrder).ToListAsync(ct);
}
