using LalibelaWonders.Modules.Catalog.Contracts;
using LalibelaWonders.Modules.Catalog.Infrastructure;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Localization;
using Microsoft.AspNetCore.Http;

namespace LalibelaWonders.Modules.Catalog.Queries;

/// <summary>The anonymous read API the tours site renders from (docs/modules/catalog/api-reference.md#public-endpoints).
/// Published content only; nothing a published page doesn't show.</summary>
internal sealed class PublicCatalogQueryHandlers(PublicCatalog site)
{
    public async Task<IResult> ToursAsync(string? locale, string? destination, string? theme, string? festival, string? days, int? maxPrice, int? month, CancellationToken ct)
    {
        if (Locale(locale) is not { } l) return BadLocale();
        int? minDays = null, maxDays = null;
        if (!string.IsNullOrWhiteSpace(days))
        {
            var parts = days.Split('-', 2);
            if (!int.TryParse(parts[0], out var lo) || (parts.Length == 2 && !int.TryParse(parts[1], out _))) return ApiResults.Validation("Days are a number or a range, like 4 or 4-7.");
            minDays = lo;
            maxDays = parts.Length == 2 ? int.Parse(parts[1], System.Globalization.CultureInfo.InvariantCulture) : lo;
        }
        if (month is < 1 or > 12) return ApiResults.Validation("The month is 1 to 12.");
        if (maxPrice is < 0) return ApiResults.Validation("The price is a whole number of US dollars.");
        return ApiResults.Ok(await site.ToursAsync(l, new PublicCatalog.TourFilter(Blank(destination), Blank(theme), Blank(festival), minDays, maxDays, maxPrice, month), ct));
    }

    public async Task<IResult> TourAsync(string slug, string? locale, CancellationToken ct)
    {
        if (Locale(locale) is not { } l) return BadLocale();
        var s = await site.LoadAsync(drafts: false, ct);
        var found = await site.ResolveAsync(s, CatalogTypes.Tour, slug, l, ct);
        if (found is null) return NotFound(CatalogTypes.Tour);
        if (found.Moved is { } moved) return ApiResults.Ok(new PublicMovedResponse(moved), "Moved.");
        var tour = s.Tours[found.Record!.Id];
        await site.LoadImagesAsync(s, PublicCatalog.TourImages(s, tour), ct);
        return ApiResults.Ok(site.TourPage(s, tour, l));
    }

    public async Task<IResult> DestinationsAsync(string? locale, CancellationToken ct)
    {
        if (Locale(locale) is not { } l) return BadLocale();
        var s = await site.LoadAsync(drafts: false, ct);
        await site.LoadImagesAsync(s, s.Destinations.Values.Select(d => d.CoverImageId), ct);
        return ApiResults.Ok(s.Destinations.Values.OrderBy(d => d.SortOrder).Select(d => site.DestinationCard(s, d, l)).ToList());
    }

    public async Task<IResult> DestinationAsync(string slug, string? locale, CancellationToken ct)
    {
        if (Locale(locale) is not { } l) return BadLocale();
        var s = await site.LoadAsync(drafts: false, ct);
        var found = await site.ResolveAsync(s, CatalogTypes.Destination, slug, l, ct);
        if (found is null) return NotFound(CatalogTypes.Destination);
        if (found.Moved is { } moved) return ApiResults.Ok(new PublicMovedResponse(moved), "Moved.");
        var destination = s.Destinations[found.Record!.Id];
        await site.LoadImagesAsync(s, PublicCatalog.DestinationImages(destination).Concat(s.Tours.Values.SelectMany(PublicCatalog.CardImages)), ct);
        return ApiResults.Ok(site.DestinationPage(s, destination, l));
    }

    public async Task<IResult> FestivalsAsync(string? locale, CancellationToken ct)
    {
        if (Locale(locale) is not { } l) return BadLocale();
        var s = await site.LoadAsync(drafts: false, ct);
        await site.LoadImagesAsync(s, s.Festivals.Values.Select(f => f.CoverImageId), ct);
        return ApiResults.Ok(s.Festivals.Values.Select(f => site.FestivalCard(s, f, l))
            .OrderBy(f => f.Dates.Count == 0 ? DateOnly.MaxValue : f.Dates[0].Start).ToList());
    }

    public async Task<IResult> FestivalAsync(string slug, string? locale, CancellationToken ct)
    {
        if (Locale(locale) is not { } l) return BadLocale();
        var s = await site.LoadAsync(drafts: false, ct);
        var found = await site.ResolveAsync(s, CatalogTypes.Festival, slug, l, ct);
        if (found is null) return NotFound(CatalogTypes.Festival);
        if (found.Moved is { } moved) return ApiResults.Ok(new PublicMovedResponse(moved), "Moved.");
        var festival = s.Festivals[found.Record!.Id];
        await site.LoadImagesAsync(s, new[] { festival.CoverImageId }.Concat(festival.GalleryImageIds.Select(g => (Guid?)g)).Concat(s.Tours.Values.SelectMany(PublicCatalog.CardImages)), ct);
        return ApiResults.Ok(site.FestivalPage(s, festival, l));
    }

    public async Task<IResult> DeparturesAsync(string? locale, DateOnly? from, DateOnly? to, CancellationToken ct)
    {
        if (Locale(locale) is not { } l) return BadLocale();
        var s = await site.LoadAsync(drafts: false, ct);
        var start = from ?? s.Today;
        var end = to ?? s.Today.AddMonths(18);
        var list = s.Departures.Where(d => d.StartDate >= start && d.StartDate <= end && site.Bookable(d))
            .Select(d => (d, t: s.Tours[d.TourId]))
            .Select(x => (link: s.Link(CatalogTypes.Tour, x.t, l), dep: site.Departure(s, x.d, x.t, l)))
            .Where(x => x.link is not null).Select(x => new PublicDepartureWithTour(x.link!, x.dep)).ToList();
        return ApiResults.Ok(list);
    }

    public async Task<IResult> SitemapAsync(string? locale, CancellationToken ct)
    {
        if (Locale(locale) is not { } l) return BadLocale();
        var s = await site.LoadAsync(drafts: false, ct);
        await site.LoadImagesAsync(s, PublicCatalog.SitemapImages(s), ct);
        return ApiResults.Ok(site.Sitemap(s, l));
    }

    private static string? Locale(string? locale) => string.IsNullOrEmpty(locale) ? Locales.Default : Locales.IsLaunch(locale) ? locale : null;

    private static IResult BadLocale() => ApiResults.Validation($"The locale is one of {string.Join(", ", Locales.Launch)}.");

    private static IResult NotFound(string type) => ApiResults.NotFound($"There's no {type} at that address.");

    private static string? Blank(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
