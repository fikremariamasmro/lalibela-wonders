using LalibelaWonders.Modules.Catalog.Contracts;
using LalibelaWonders.Modules.Catalog.Infrastructure;
using LalibelaWonders.Modules.Catalog.Persistence.Entities;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Localization;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Catalog.Queries;

/// <summary>The admin's reads. Need <see cref="CatalogPermissionCodes.View"/>.</summary>
internal sealed class CatalogQueryHandlers(CatalogStore store, CatalogViews views, PublicCatalog site)
{
    public async Task<IResult> ListAsync(Caller caller, string type, string? status, string? search, CancellationToken ct)
    {
        if (!caller.HasPermission(CatalogPermissionCodes.View)) return ApiResults.Forbidden();
        if (status is not (null or "" or RecordStatus.Draft or RecordStatus.Published or RecordStatus.Archived)) return ApiResults.Validation("The status is draft, published or archived.");
        if (search?.Length > 100) return ApiResults.Validation("Search is limited to 100 characters.");
        var db = store.Db;
        List<ICatalogRecord> records = type switch
        {
            CatalogTypes.Tour => [.. await db.Tours.AsNoTracking().ToListAsync(ct)],
            CatalogTypes.Destination => [.. await db.Destinations.AsNoTracking().ToListAsync(ct)],
            _ => [.. await db.Festivals.AsNoTracking().ToListAsync(ct)],
        };
        records = [.. records.Where(r => string.IsNullOrEmpty(status) ? r.Status != RecordStatus.Archived : r.Status == status)];
        if (TextRules.Blank(search) is { } q)
            records = [.. records.Where(r => r.Translations.Values.Any(t => t.Heading?.Contains(q, StringComparison.OrdinalIgnoreCase) == true)
                || (r as Tour)?.Code.Contains(q, StringComparison.OrdinalIgnoreCase) == true || (r as Festival)?.Code.Contains(q, StringComparison.OrdinalIgnoreCase) == true)];
        var ordered = records.OrderBy(CatalogViews.SortOrderOf).ThenBy(r => TextRules.In(r.Translations, Locales.Default)?.Heading, StringComparer.OrdinalIgnoreCase).ToList();
        return ApiResults.Ok(await views.SummariesAsync(type, ordered, ct));
    }

    public async Task<IResult> GetAsync(Caller caller, string type, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(CatalogPermissionCodes.View)) return ApiResults.Forbidden();
        var record = await store.FindAsync(type, id, tracking: false, ct);
        return record is null ? ApiResults.NotFound(CatalogStore.NotFound(type)) : ApiResults.Ok(await views.DetailAsync(type, record, ct));
    }

    /// <summary>The page as the public API would return it, drafts included: for the admin's page and search preview.</summary>
    public async Task<IResult> PreviewAsync(Caller caller, string type, Guid id, string locale, CancellationToken ct)
    {
        if (!caller.HasPermission(CatalogPermissionCodes.View)) return ApiResults.Forbidden();
        if (!Locales.IsLaunch(locale)) return ApiResults.Validation($"Pages are shown in {string.Join(", ", Locales.Launch)}.");
        var s = await site.LoadAsync(drafts: true, ct);
        switch (type)
        {
            case CatalogTypes.Tour when s.Tours.TryGetValue(id, out var tour):
                await site.LoadImagesAsync(s, PublicCatalog.TourImages(s, tour), ct);
                return ApiResults.Ok(site.TourPage(s, tour, locale));
            case CatalogTypes.Destination when s.Destinations.TryGetValue(id, out var destination):
                await site.LoadImagesAsync(s, PublicCatalog.DestinationImages(destination).Concat(s.Tours.Values.SelectMany(PublicCatalog.CardImages)), ct);
                return ApiResults.Ok(site.DestinationPage(s, destination, locale));
            case CatalogTypes.Festival when s.Festivals.TryGetValue(id, out var festival):
                await site.LoadImagesAsync(s, new[] { festival.CoverImageId }.Concat(festival.GalleryImageIds.Select(g => (Guid?)g)).Concat(s.Tours.Values.SelectMany(PublicCatalog.CardImages)), ct);
                return ApiResults.Ok(site.FestivalPage(s, festival, locale));
            default:
                return ApiResults.NotFound($"That {type} doesn't exist or is archived.");
        }
    }

    public async Task<IResult> DeparturesAsync(Caller caller, Guid? tourId, DateOnly? from, DateOnly? to, string? status, CancellationToken ct)
    {
        if (!caller.HasPermission(CatalogPermissionCodes.View)) return ApiResults.Forbidden();
        if (status is not null && !DepartureStatus.All.Contains(status)) return ApiResults.Validation("The status is open, guaranteed, closed or cancelled.");
        var db = store.Db;
        var start = from ?? store.Today;
        var query = db.Departures.AsNoTracking().Where(d => d.StartDate >= start);
        if (to is { } end) query = query.Where(d => d.StartDate <= end);
        if (tourId is { } t) query = query.Where(d => d.TourId == t);
        if (status is not null) query = query.Where(d => d.Status == status);
        var departures = await query.OrderBy(d => d.StartDate).Take(500).ToListAsync(ct);
        var tourIds = departures.Select(d => d.TourId).Distinct().ToList();
        var tours = await db.Tours.AsNoTracking().Where(x => tourIds.Contains(x.Id)).ToDictionaryAsync(x => x.Id, ct);
        return ApiResults.Ok(departures.Select(d => CatalogViews.Departure(d, tours[d.TourId])).ToList());
    }

    public async Task<IResult> FestivalDatesAsync(Caller caller, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(CatalogPermissionCodes.View)) return ApiResults.Forbidden();
        var festival = await CatalogStore.WithParts(store.Db.Festivals.AsNoTracking()).FirstOrDefaultAsync(f => f.Id == id, ct);
        return festival is null ? ApiResults.NotFound(CatalogStore.NotFound(CatalogTypes.Festival)) : ApiResults.Ok(CatalogViews.Years(festival, store.Today));
    }

    public async Task<IResult> SuggestSlugAsync(Caller caller, string? type, string? locale, string? text, Guid? id, CancellationToken ct)
    {
        if (!caller.HasPermission(CatalogPermissionCodes.Edit)) return ApiResults.Forbidden();
        if (type is null || !CatalogTypes.All.Contains(type)) return ApiResults.Validation("The type is tour, destination or festival.");
        if (!Locales.IsLaunch(locale)) return ApiResults.Validation($"The locale is one of {string.Join(", ", Locales.Launch)}.");
        if (string.IsNullOrWhiteSpace(text) || text.Length > 200) return ApiResults.Validation("Give the title to make an address from (up to 200 characters).");
        return ApiResults.Ok(new SlugSuggestion(await store.FreeSlugAsync(type, locale!, text, id, ct)));
    }
}
