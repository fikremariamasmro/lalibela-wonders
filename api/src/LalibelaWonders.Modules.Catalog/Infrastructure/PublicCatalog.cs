using LalibelaWonders.Modules.Catalog.Contracts;
using LalibelaWonders.Modules.Catalog.Persistence.Entities;
using LalibelaWonders.Shared.Localization;
using LalibelaWonders.Shared.Media;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Catalog.Infrastructure;

/// <summary>The catalogue as the public site sees it: published records only (or, for the admin's
/// preview, drafts too), each locale shown only once reviewed with English as the fallback, and no
/// links to anything not shown. The whole published catalogue is tens of records, so a request
/// loads it at once; the tours site caches the pages in front of this.</summary>
internal sealed class PublicCatalog(CatalogStore store, IMediaLookup media)
{
    public sealed class Snapshot
    {
        public required bool Drafts { get; init; }
        public required DateOnly Today { get; init; }
        public required Dictionary<Guid, Tour> Tours { get; init; }
        public required Dictionary<Guid, Destination> Destinations { get; init; }
        public required Dictionary<Guid, Festival> Festivals { get; init; }
        public required List<Slug> Slugs { get; init; }
        public required List<Departure> Departures { get; init; }
        public IReadOnlyDictionary<Guid, MediaImage> Images { get; set; } = new Dictionary<Guid, MediaImage>();

        /// <summary>The locale a record is shown in: the one asked for once reviewed (in a preview, once written), else English.</summary>
        public string Effective(ICatalogRecord r, string locale) =>
            locale != Locales.Default && (TextRules.IsReviewed(r, locale) || (Drafts && r.Translations.ContainsKey(locale))) ? locale : Locales.Default;

        public string? SlugOf(string type, Guid id, string locale) =>
            Slugs.FirstOrDefault(s => s.EntityType == type && s.EntityId == id && s.Locale == locale)?.Value;

        public Texts TextsOf(Dictionary<string, Texts> translations, string locale) =>
            translations.GetValueOrDefault(locale) ?? translations.GetValueOrDefault(Locales.Default) ?? new Texts();

        public PublicLink? Link(string type, ICatalogRecord? r, string locale)
        {
            if (r is null) return null;
            var effective = Effective(r, locale);
            var slug = SlugOf(type, r.Id, effective) ?? SlugOf(type, r.Id, Locales.Default);
            var name = TextsOf(r.Translations, effective).Heading;
            return slug is null || name is null ? null
                : r is Destination d ? new PublicLink(type, slug, name, d.Latitude, d.Longitude) : new PublicLink(type, slug, name);
        }

        public MediaImage? Image(Guid? id) => id is { } i ? Images.GetValueOrDefault(i) : null;

        public IReadOnlyDictionary<string, string> Alternates(string type, ICatalogRecord r) =>
            Locales.Launch.Where(l => l == Locales.Default || TextRules.IsReviewed(r, l) || (Drafts && r.Translations.ContainsKey(l)))
                .Select(l => (l, slug: SlugOf(type, r.Id, l))).Where(x => x.slug is not null).ToDictionary(x => x.l, x => x.slug!);
    }

    public async Task<Snapshot> LoadAsync(bool drafts, CancellationToken ct)
    {
        var db = store.Db;
        var today = store.Today;
        var tours = await CatalogStore.WithParts(db.Tours.AsNoTracking())
            .Where(t => drafts ? t.Status != RecordStatus.Archived : t.Status == RecordStatus.Published).ToListAsync(ct);
        var destinations = await CatalogStore.WithParts(db.Destinations.AsNoTracking())
            .Where(d => drafts ? d.Status != RecordStatus.Archived : d.Status == RecordStatus.Published).ToListAsync(ct);
        var festivals = await CatalogStore.WithParts(db.Festivals.AsNoTracking())
            .Where(f => drafts ? f.Status != RecordStatus.Archived : f.Status == RecordStatus.Published).ToListAsync(ct);
        var slugs = await db.Slugs.AsNoTracking().Where(s => s.IsCurrent).ToListAsync(ct);
        var tourIds = tours.Select(t => t.Id).ToList();
        var departures = await db.Departures.AsNoTracking()
            .Where(d => tourIds.Contains(d.TourId) && d.StartDate >= today && d.Status != DepartureStatus.Cancelled)
            .OrderBy(d => d.StartDate).ToListAsync(ct);
        return new Snapshot
        {
            Drafts = drafts, Today = today, Tours = tours.ToDictionary(t => t.Id), Destinations = destinations.ToDictionary(d => d.Id),
            Festivals = festivals.ToDictionary(f => f.Id), Slugs = slugs, Departures = departures,
        };
    }

    public async Task LoadImagesAsync(Snapshot s, IEnumerable<Guid?> ids, CancellationToken ct) =>
        s.Images = await media.FindAsync([.. ids.OfType<Guid>().Distinct()], ct);

    /// <summary>Where a public address points: the record, a redirect, or nothing.</summary>
    public sealed record Resolved(ICatalogRecord? Record, PublicMoved? Moved);

    public async Task<Resolved?> ResolveAsync(Snapshot s, string type, string slug, string locale, CancellationToken ct)
    {
        var db = store.Db;
        var rows = await db.Slugs.AsNoTracking()
            .Where(x => x.EntityType == type && x.Value == slug && (x.Locale == locale || x.Locale == Locales.Default)).ToListAsync(ct);
        var row = rows.OrderBy(x => x.Locale == locale ? 0 : 1).FirstOrDefault();
        if (row is null) return null;
        ICatalogRecord? record = type switch
        {
            CatalogTypes.Tour => s.Tours.GetValueOrDefault(row.EntityId),
            CatalogTypes.Destination => s.Destinations.GetValueOrDefault(row.EntityId),
            _ => s.Festivals.GetValueOrDefault(row.EntityId),
        };
        if (record is null)
        {
            var archived = type switch
            {
                CatalogTypes.Tour => await db.Tours.AsNoTracking().AnyAsync(t => t.Id == row.EntityId && t.Status == RecordStatus.Archived, ct),
                CatalogTypes.Destination => await db.Destinations.AsNoTracking().AnyAsync(d => d.Id == row.EntityId && d.Status == RecordStatus.Archived, ct),
                _ => await db.Festivals.AsNoTracking().AnyAsync(f => f.Id == row.EntityId && f.Status == RecordStatus.Archived, ct),
            };
            if (!archived) return null;
            if (type == CatalogTypes.Tour)
            {
                var first = await db.TourDestinations.AsNoTracking().Where(td => td.TourId == row.EntityId).OrderBy(td => td.Position)
                    .Select(td => td.DestinationId).ToListAsync(ct);
                var live = first.Select(id => s.Destinations.GetValueOrDefault(id)).FirstOrDefault(d => d is not null);
                return new Resolved(null, new PublicMoved(CatalogTypes.Destination, s.Link(CatalogTypes.Destination, live, locale)?.Slug, locale));
            }
            return new Resolved(null, new PublicMoved(type, null, locale));
        }
        var effective = s.Effective(record, locale);
        var current = s.SlugOf(type, record.Id, effective);
        // A former address, or another locale's address for a locale that is shown: redirect to the one in use.
        return current == slug
            ? new Resolved(record, null)
            : new Resolved(null, new PublicMoved(type, current, locale));
    }

    // ---- Tours -------------------------------------------------------------------------------------

    private static IEnumerable<T> Live<T>(IEnumerable<Guid> ids, Dictionary<Guid, T> found) => ids.Select(found.GetValueOrDefault).OfType<T>();

    public bool Bookable(Departure d) => d.Status is DepartureStatus.Open or DepartureStatus.Guaranteed && d.FreeSeats > 0;

    public static IEnumerable<Guid?> CardImages(Tour t) => [t.CoverImageId];

    public PublicTourCard Card(Snapshot s, Tour t, string locale)
    {
        var effective = s.Effective(t, locale);
        var texts = s.TextsOf(t.Translations, effective);
        var from = PriceRules.From(t.PriceTiers);
        return new PublicTourCard(t.Id, s.SlugOf(CatalogTypes.Tour, t.Id, effective) ?? "", effective, texts.Title ?? "", texts.Summary, t.Days, t.Nights, t.Mode,
            t.Themes, t.Difficulty, t.PriceOnRequest, from is { } f ? new PublicFrom(f.Cents, f.MinTravellers) : null, s.Image(t.CoverImageId),
            [.. Live(t.Destinations.OrderBy(d => d.Position).Select(d => d.DestinationId), s.Destinations).Select(d => s.Link(CatalogTypes.Destination, d, locale)).OfType<PublicLink>()],
            [.. Live(t.Festivals.Select(f => f.FestivalId), s.Festivals).Select(f => s.Link(CatalogTypes.Festival, f, locale)).OfType<PublicLink>()],
            t.Featured, s.Departures.Where(d => d.TourId == t.Id && Bookable(d)).Select(d => (DateOnly?)d.StartDate).FirstOrDefault());
    }

    public sealed record TourFilter(string? Destination, string? Theme, string? Festival, int? MinDays, int? MaxDays, int? MaxPrice, int? Month);

    public async Task<PublicTourList> ToursAsync(string locale, TourFilter filter, CancellationToken ct)
    {
        var s = await LoadAsync(drafts: false, ct);
        var all = s.Tours.Values.OrderBy(t => t.SortOrder).ThenBy(t => s.TextsOf(t.Translations, Locales.Default).Title, StringComparer.Ordinal).ToList();
        await LoadImagesAsync(s, all.SelectMany(CardImages), ct);
        var cards = all.Select(t => (tour: t, card: Card(s, t, locale))).ToList();

        var chosen = cards.Where(c =>
            (filter.Destination is null || c.card.Destinations.Any(d => d.Slug == filter.Destination)) &&
            (filter.Theme is null || c.tour.Themes.Contains(filter.Theme)) &&
            (filter.Festival is null || c.card.Festivals.Any(f => f.Slug == filter.Festival)) &&
            (filter.MinDays is null || c.tour.Days >= filter.MinDays) &&
            (filter.MaxDays is null || c.tour.Days <= filter.MaxDays) &&
            (filter.MaxPrice is null || (c.card.From is { } from && from.PriceCents <= filter.MaxPrice * 100L)) &&
            (filter.Month is not { } month
                || Live(c.tour.Destinations.Select(d => d.DestinationId), s.Destinations).Any(d => d.BestMonths.Contains((short)month))
                || s.Departures.Any(d => d.TourId == c.tour.Id && Bookable(d) && d.StartDate.Month == month)));

        var facets = new PublicTourFacets(
            [.. cards.SelectMany(c => c.card.Destinations).GroupBy(d => d.Slug).Select(g => new PublicFacet(g.Key, g.First().Name, g.Count())).OrderByDescending(f => f.Count).ThenBy(f => f.Name, StringComparer.Ordinal)],
            [.. cards.SelectMany(c => c.tour.Themes).GroupBy(t => t).Select(g => new PublicFacet(g.Key, null, g.Count())).OrderByDescending(f => f.Count).ThenBy(f => f.Key, StringComparer.Ordinal)],
            [.. cards.SelectMany(c => c.card.Festivals).GroupBy(f => f.Slug).Select(g => new PublicFacet(g.Key, g.First().Name, g.Count())).OrderByDescending(f => f.Count).ThenBy(f => f.Name, StringComparer.Ordinal)],
            all.Count == 0 ? 0 : all.Min(t => t.Days), all.Count == 0 ? 0 : all.Max(t => t.Days));
        return new PublicTourList(locale, [.. chosen.Select(c => c.card)], facets);
    }

    public static IEnumerable<Guid?> TourImages(Snapshot s, Tour t) =>
        new[] { t.CoverImageId }.Concat(t.GalleryImageIds.Select(g => (Guid?)g)).Concat(t.Itinerary.Select(d => d.ImageId))
            .Concat(t.Itinerary.SelectMany(d => d.AttractionIds).Select(a => s.Destinations.Values.SelectMany(x => x.Attractions).FirstOrDefault(x => x.Id == a)?.ImageId));

    public PublicTour TourPage(Snapshot s, Tour t, string locale)
    {
        var effective = s.Effective(t, locale);
        var texts = s.TextsOf(t.Translations, effective);
        var attractions = s.Destinations.Values.SelectMany(d => d.Attractions).ToDictionary(a => a.Id);
        var from = PriceRules.From(t.PriceTiers);
        return new PublicTour(
            t.Id, s.SlugOf(CatalogTypes.Tour, t.Id, effective) ?? "", effective, s.Alternates(CatalogTypes.Tour, t), texts.Title ?? "", texts.Summary, texts.Body,
            texts.Highlights ?? [], texts.Includes ?? [], texts.Excludes ?? [], texts.MeetingPoint,
            new PublicSeo(texts.SeoTitle ?? texts.Title ?? "", texts.SeoDescription ?? texts.Summary),
            t.Mode, t.Days, t.Nights, t.Themes, t.Difficulty, t.MinTravellers, t.MaxTravellers,
            s.Link(CatalogTypes.Destination, t.StartDestinationId is { } a ? s.Destinations.GetValueOrDefault(a) : null, locale),
            s.Link(CatalogTypes.Destination, t.EndDestinationId is { } b ? s.Destinations.GetValueOrDefault(b) : null, locale),
            [.. Live(t.Destinations.OrderBy(d => d.Position).Select(d => d.DestinationId), s.Destinations).Select(d => s.Link(CatalogTypes.Destination, d, locale)).OfType<PublicLink>()],
            [.. Live(t.Festivals.Select(f => f.FestivalId), s.Festivals).Select(f => s.Link(CatalogTypes.Festival, f, locale)).OfType<PublicLink>()],
            [.. t.Itinerary.OrderBy(d => d.DayNumber).Select(d =>
            {
                var day = s.TextsOf(d.Translations, effective);
                return new PublicDay(d.DayNumber, day.Title, day.Description,
                    s.Link(CatalogTypes.Destination, d.OvernightDestinationId is { } n ? s.Destinations.GetValueOrDefault(n) : null, locale), d.Meals,
                    [.. d.AttractionIds.Select(attractions.GetValueOrDefault).OfType<Attraction>().Select(x => Attraction(s, x, effective))], s.Image(d.ImageId));
            })],
            [.. t.Faqs.OrderBy(f => f.Position).Select(f => s.TextsOf(f.Translations, effective)).Where(f => f.Question is not null && f.Answer is not null)
                .Select(f => new PublicFaq(f.Question!, f.Answer!))],
            new PublicPrices(t.PriceOnRequest, [.. t.PriceTiers.OrderBy(p => p.MinTravellers).Select(p => new PriceTierView(p.MinTravellers, p.MaxTravellers, p.PriceCents))],
                from is { } f ? new PublicFrom(f.Cents, f.MinTravellers) : null, t.SingleSupplementCents),
            [.. s.Departures.Where(d => d.TourId == t.Id).Select(d => Departure(s, d, t, locale))],
            s.Image(t.CoverImageId), [.. t.GalleryImageIds.Select(g => s.Image(g)).OfType<MediaImage>()], t.PublishedAtUtc, t.UpdatedAtUtc);
    }

    public PublicDeparture Departure(Snapshot s, Departure d, Tour t, string locale) => new(
        d.Id, d.StartDate, d.StartDate.AddDays(t.Days - 1), d.PriceCents, d.Status, d.FreeSeats, d.FreeSeats == 0 || d.Status == DepartureStatus.Closed,
        (d.Translations.GetValueOrDefault(locale) ?? d.Translations.GetValueOrDefault(Locales.Default))?.Note,
        s.Link(CatalogTypes.Festival, d.FestivalId is { } f ? s.Festivals.GetValueOrDefault(f) : null, locale));

    private static PublicAttraction Attraction(Snapshot s, Attraction a, string effective)
    {
        var texts = s.TextsOf(a.Translations, effective);
        return new PublicAttraction(texts.Name ?? "", texts.Description, a.Kind, a.Unesco, a.Latitude, a.Longitude, s.Image(a.ImageId));
    }

    // ---- Destinations and festivals ----------------------------------------------------------------

    public PublicDestinationCard DestinationCard(Snapshot s, Destination d, string locale)
    {
        var effective = s.Effective(d, locale);
        var texts = s.TextsOf(d.Translations, effective);
        return new PublicDestinationCard(d.Id, s.SlugOf(CatalogTypes.Destination, d.Id, effective) ?? "", effective, texts.Name ?? "", texts.Summary, d.Region,
            [.. d.BestMonths.Select(m => (int)m).Order()], s.Image(d.CoverImageId), d.Featured);
    }

    public static IEnumerable<Guid?> DestinationImages(Destination d) =>
        new[] { d.CoverImageId }.Concat(d.GalleryImageIds.Select(g => (Guid?)g)).Concat(d.Attractions.Select(a => a.ImageId));

    public PublicDestination DestinationPage(Snapshot s, Destination d, string locale)
    {
        var effective = s.Effective(d, locale);
        var texts = s.TextsOf(d.Translations, effective);
        var tours = s.Tours.Values.Where(t => t.Destinations.Any(x => x.DestinationId == d.Id)).OrderBy(t => t.SortOrder).Select(t => Card(s, t, locale));
        return new PublicDestination(d.Id, s.SlugOf(CatalogTypes.Destination, d.Id, effective) ?? "", effective, s.Alternates(CatalogTypes.Destination, d),
            texts.Name ?? "", texts.Summary, texts.Body, texts.Highlights ?? [], new PublicSeo(texts.SeoTitle ?? texts.Name ?? "", texts.SeoDescription ?? texts.Summary),
            d.Region, d.Latitude, d.Longitude, [.. d.BestMonths.Select(m => (int)m).Order()],
            [.. d.Attractions.OrderBy(a => a.SortOrder).Select(a => Attraction(s, a, effective)).Where(a => a.Name.Length > 0)],
            [.. tours], s.Image(d.CoverImageId), [.. d.GalleryImageIds.Select(g => s.Image(g)).OfType<MediaImage>()], d.UpdatedAtUtc);
    }

    public static List<DateRange> Dates(Festival f, DateOnly today) => [.. FestivalDates.Upcoming(f, today).Select(o => new DateRange(o.Start, o.End))];

    public PublicFestivalCard FestivalCard(Snapshot s, Festival f, string locale)
    {
        var effective = s.Effective(f, locale);
        var texts = s.TextsOf(f.Translations, effective);
        return new PublicFestivalCard(f.Id, s.SlugOf(CatalogTypes.Festival, f.Id, effective) ?? "", effective, texts.Name ?? "", texts.Summary, Dates(f, s.Today), s.Image(f.CoverImageId));
    }

    public PublicFestival FestivalPage(Snapshot s, Festival f, string locale)
    {
        var effective = s.Effective(f, locale);
        var texts = s.TextsOf(f.Translations, effective);
        var tours = s.Tours.Values.Where(t => t.Festivals.Any(x => x.FestivalId == f.Id)).OrderBy(t => t.SortOrder).ToList();
        var departures = s.Departures.Where(d => d.FestivalId == f.Id && Bookable(d) && s.Tours.ContainsKey(d.TourId))
            .Select(d => (d, t: s.Tours[d.TourId])).Select(x => (link: s.Link(CatalogTypes.Tour, x.t, locale), dep: Departure(s, x.d, x.t, locale)))
            .Where(x => x.link is not null).Select(x => new PublicDepartureWithTour(x.link!, x.dep));
        return new PublicFestival(f.Id, s.SlugOf(CatalogTypes.Festival, f.Id, effective) ?? "", effective, s.Alternates(CatalogTypes.Festival, f),
            texts.Name ?? "", texts.Summary, texts.Body, texts.Highlights ?? [], new PublicSeo(texts.SeoTitle ?? texts.Name ?? "", texts.SeoDescription ?? texts.Summary),
            Dates(f, s.Today), [.. Live(f.DestinationIds, s.Destinations).Select(d => s.Link(CatalogTypes.Destination, d, locale)).OfType<PublicLink>()],
            [.. tours.Select(t => Card(s, t, locale))], [.. departures], s.Image(f.CoverImageId), [.. f.GalleryImageIds.Select(g => s.Image(g)).OfType<MediaImage>()], f.UpdatedAtUtc);
    }

    // ---- Sitemap -------------------------------------------------------------------------------------

    public List<PublicSitemapEntry> Sitemap(Snapshot s, string locale)
    {
        IEnumerable<(string Type, ICatalogRecord Record)> all =
            s.Tours.Values.Select(t => (CatalogTypes.Tour, (ICatalogRecord)t))
                .Concat(s.Destinations.Values.Select(d => (CatalogTypes.Destination, (ICatalogRecord)d)))
                .Concat(s.Festivals.Values.Select(f => (CatalogTypes.Festival, (ICatalogRecord)f)));
        return [.. all.Where(x => locale == Locales.Default || TextRules.IsReviewed(x.Record, locale))
            .Select(x => (x.Type, x.Record, slug: s.SlugOf(x.Type, x.Record.Id, locale)))
            .Where(x => x.slug is not null)
            .Select(x => new PublicSitemapEntry(x.Type, x.slug!, s.Alternates(x.Type, x.Record), x.Record.UpdatedAtUtc,
                [.. new[] { x.Record.CoverImageId }.OfType<Guid>().Concat(x.Record.GalleryImageIds)],
                [.. new[] { x.Record.CoverImageId }.OfType<Guid>().Concat(x.Record.GalleryImageIds).Select(id => SitemapUrl(s.Image(id))).OfType<string>().Take(20)]))];
    }

    /// <summary>The cover and gallery of every live record: the images an image sitemap lists.</summary>
    public static IEnumerable<Guid?> SitemapImages(Snapshot s) =>
        s.Tours.Values.Cast<ICatalogRecord>().Concat(s.Destinations.Values).Concat(s.Festivals.Values)
            .SelectMany(r => new[] { r.CoverImageId }.Concat(r.GalleryImageIds.Select(g => (Guid?)g)));

    /// <summary>A large JPEG of the image, the version search engines index best.</summary>
    private static string? SitemapUrl(MediaImage? image) =>
        image?.Sources.Where(x => x.Format == "jpeg").OrderBy(x => Math.Abs(x.Width - 1600)).Select(x => x.Url).FirstOrDefault();
}
