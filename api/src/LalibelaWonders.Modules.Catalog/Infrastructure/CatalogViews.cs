using System.Globalization;
using LalibelaWonders.Modules.Catalog.Contracts;
using LalibelaWonders.Modules.Catalog.Persistence.Entities;
using LalibelaWonders.Shared.Localization;
using LalibelaWonders.Shared.Media;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Catalog.Infrastructure;

/// <summary>What stops a record going live (docs/modules/catalog/domain-model.md#publishing).</summary>
internal sealed class PublishChecks(CatalogStore store, IMediaLookup media)
{
    public async Task<PublishCheck> CheckAsync(string type, ICatalogRecord record, IReadOnlyDictionary<Guid, MediaImage>? images, CancellationToken ct)
    {
        var db = store.Db;
        var problems = new List<PublishProblem>();
        if (!TextRules.IsReviewed(record, Locales.Default))
            problems.Add(new("english_not_reviewed", "The English texts aren't marked reviewed."));
        if (record.CoverImageId is not { } cover) problems.Add(new("no_cover", "Choose a cover image."));
        else
        {
            images ??= await media.FindAsync([cover], ct);
            if (!images.TryGetValue(cover, out var image)) problems.Add(new("cover_missing", "The cover image is no longer in the media library."));
            else if (!image.HasAlt) problems.Add(new("cover_alt", "The cover image has no English alt text."));
        }

        switch (record)
        {
            case Tour t:
                var destinationIds = t.Destinations.Select(d => d.DestinationId).ToList();
                if (!await db.Destinations.AnyAsync(d => destinationIds.Contains(d.Id) && d.Status == RecordStatus.Published, ct))
                    problems.Add(new("no_destination", "Add at least one published destination."));
                if (t.Itinerary.Count != t.Days)
                    problems.Add(new("missing_days", $"The tour is {t.Days} days long but has {t.Itinerary.Count} itinerary days."));
                if (TourModes.SellsPrivately(t.Mode) && !t.PriceOnRequest && t.PriceTiers.Count == 0)
                    problems.Add(new("no_prices", "Add prices, or mark the tour price on request."));
                if (t.Mode == TourModes.Scheduled && !await db.Departures.AnyAsync(d => d.TourId == t.Id && d.StartDate > store.Today
                        && (d.Status == DepartureStatus.Open || d.Status == DepartureStatus.Guaranteed), ct))
                    problems.Add(new("no_departures", "A tour that runs only on set dates needs at least one future open departure."));
                break;
            case Destination d when d.Latitude is null || d.Longitude is null:
                problems.Add(new("no_location", "Set the destination's location."));
                break;
        }
        return new PublishCheck(problems.Count == 0, problems);
    }
}

/// <summary>Records as the admin sees them.</summary>
internal sealed class CatalogViews(CatalogStore store, IMediaLookup media, PublishChecks checks)
{
    public static string VersionOf(uint version) => version.ToString(CultureInfo.InvariantCulture);

    public static IReadOnlyDictionary<string, string> LocaleStatuses(ICatalogRecord r) =>
        Locales.Launch.ToDictionary(l => l, l => TextRules.StatusOf(r.Translations, l));

    public static string? Preview(MediaImage? image) =>
        image?.Sources.Where(s => s.Format == "webp").OrderBy(s => Math.Abs(s.Width - 320)).FirstOrDefault()?.Url;

    public async Task<List<RecordSummary>> SummariesAsync(string type, IReadOnlyList<ICatalogRecord> records, CancellationToken ct)
    {
        var images = await media.FindAsync([.. records.Select(r => r.CoverImageId).OfType<Guid>().Distinct()], ct);
        return [.. records.Select(r =>
        {
            var tour = r as Tour;
            return new RecordSummary(r.Id, type, TextRules.In(r.Translations, Locales.Default)?.Heading, tour?.Code ?? (r as Festival)?.Code, r.Status,
                LocaleStatuses(r), Preview(r.CoverImageId is { } c ? images.GetValueOrDefault(c) : null),
                (r as Tour)?.Featured ?? (r as Destination)?.Featured ?? false, SortOrderOf(r), tour?.Days, tour?.Mode, r.UpdatedAtUtc);
        })];
    }

    public static int SortOrderOf(ICatalogRecord r) => r switch { Tour t => t.SortOrder, Destination d => d.SortOrder, Festival f => f.SortOrder, _ => 0 };

    public static IEnumerable<Guid> ImageIds(ICatalogRecord r)
    {
        if (r.CoverImageId is { } cover) yield return cover;
        foreach (var id in r.GalleryImageIds) yield return id;
        var more = r switch
        {
            Tour t => t.Itinerary.Select(d => d.ImageId),
            Destination d => d.Attractions.Select(a => a.ImageId),
            _ => [],
        };
        foreach (var id in more.OfType<Guid>()) yield return id;
    }

    public async Task<RecordDetail> DetailAsync(string type, ICatalogRecord r, CancellationToken ct)
    {
        var images = await media.FindAsync([.. ImageIds(r).Distinct()], ct);
        var slugs = await store.SlugsAsync(type, [r.Id], ct);
        var locales = Locales.Launch.ToDictionary(l => l, l => new LocaleState(
            TextRules.StatusOf(r.Translations, l),
            slugs.FirstOrDefault(s => s.Locale == l && s.IsCurrent)?.Value,
            [.. slugs.Where(s => s.Locale == l && !s.IsCurrent).Select(s => s.Value)]));
        object structure = r switch
        {
            Tour t => TourStructure(t),
            Destination d => DestinationStructure(d),
            Festival f => FestivalStructure(f, store.Today),
            _ => throw new InvalidOperationException(),
        };
        var check = await checks.CheckAsync(type, r, images, ct);
        return new RecordDetail(r.Id, type, r.Status, VersionOf(r.Version), TextRules.In(r.Translations, Locales.Default)?.Heading, locales,
            r.Translations, structure, check, images, r.PublishedAtUtc, CreatedOf(r), r.UpdatedAtUtc);
    }

    private static DateTimeOffset CreatedOf(ICatalogRecord r) => r switch { Tour t => t.CreatedAtUtc, Destination d => d.CreatedAtUtc, Festival f => f.CreatedAtUtc, _ => default };

    public static PricesView Prices(Tour t) => new(t.PriceOnRequest,
        [.. t.PriceTiers.OrderBy(p => p.MinTravellers).Select(p => new PriceTierView(p.MinTravellers, p.MaxTravellers, p.PriceCents))],
        t.SingleSupplementCents, t.DepositPercent, [.. PriceRules.DefaultBands.Select(b => new PriceBand(b.Min, b.Max))]);

    private static TourStructureView TourStructure(Tour t) => new(
        t.Code, t.Mode, t.Days, t.Nights, t.Themes, t.Difficulty, t.MinTravellers, t.MaxTravellers, t.StartDestinationId, t.EndDestinationId,
        [.. t.Destinations.OrderBy(d => d.Position).Select(d => d.DestinationId)], [.. t.Festivals.Select(f => f.FestivalId)],
        t.CoverImageId, t.GalleryImageIds, t.Featured, t.SortOrder,
        [.. t.Itinerary.OrderBy(d => d.DayNumber).Select(d => new TourDayView(d.Id, d.DayNumber, d.OvernightDestinationId, d.Meals, d.AttractionIds, d.ImageId, d.Translations))],
        [.. t.Faqs.OrderBy(f => f.Position).Select(f => new TourFaqView(f.Id, f.Position, f.Translations))],
        Prices(t));

    private static DestinationStructureView DestinationStructure(Destination d) => new(
        d.Region, d.Latitude, d.Longitude, [.. d.BestMonths.Select(m => (int)m).Order()], d.CoverImageId, d.GalleryImageIds, d.Featured, d.SortOrder,
        [.. d.Attractions.OrderBy(a => a.SortOrder).Select(a => new AttractionView(a.Id, a.Kind, a.Latitude, a.Longitude, a.Unesco, a.ImageId, a.SortOrder, a.Translations))]);

    public static IReadOnlyList<FestivalYearView> Years(Festival f, DateOnly today) =>
        [.. Enumerable.Range(today.Year, 3).Select(y =>
        {
            var computed = FestivalDates.Computed(f, y);
            var o = f.DateOverrides.FirstOrDefault(x => x.GregorianYear == y);
            var effective = FestivalDates.In(f, y);
            return new FestivalYearView(y, computed is null ? null : new DateRange(computed.Start, computed.End),
                o is null ? null : new DateRange(o.StartDate, o.EndDate), o?.Note, effective is null ? null : new DateRange(effective.Start, effective.End));
        })];

    private static FestivalStructureView FestivalStructure(Festival f, DateOnly today) => new(
        f.Code, f.Rule, f.EthiopianMonth, f.EthiopianDay, f.EasterOffsetDays, f.StartOffsetDays, f.LengthDays, f.DestinationIds,
        f.CoverImageId, f.GalleryImageIds, f.SortOrder, Years(f, today));

    public static DepartureView Departure(Departure d, Tour t) => new(
        d.Id, d.TourId, t.Code, TextRules.In(t.Translations, Locales.Default)?.Title, d.StartDate, d.StartDate.AddDays(t.Days - 1), d.Seats, d.SeatsHeld,
        d.FreeSeats, d.FreeSeats == 0 || d.Status == DepartureStatus.Closed, d.PriceCents, d.Status, d.CancelReason, d.FestivalId,
        d.Translations.Where(kv => kv.Value.Note is not null).ToDictionary(kv => kv.Key, kv => kv.Value.Note!), VersionOf(d.Version));
}
