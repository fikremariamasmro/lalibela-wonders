using LalibelaWonders.Modules.Catalog.Persistence.Entities;
using LalibelaWonders.Shared.Media;

namespace LalibelaWonders.Modules.Catalog.Contracts;

// ---- Requests --------------------------------------------------------------------------------

/// <summary>A new draft from its English title (tour) or name (destination, festival).</summary>
public sealed record CreateRecordRequest(string? Heading, string? Code);

/// <summary>One locale's texts as sent; each row type uses only its own fields (the rest are ignored).</summary>
public sealed record TextsInput
{
    public string? Title { get; init; }
    public string? Name { get; init; }
    public string? Summary { get; init; }
    public string? Body { get; init; }
    public IReadOnlyList<string>? Highlights { get; init; }
    public IReadOnlyList<string>? Includes { get; init; }
    public IReadOnlyList<string>? Excludes { get; init; }
    public string? MeetingPoint { get; init; }
    public string? SeoTitle { get; init; }
    public string? SeoDescription { get; init; }
    public string? Description { get; init; }
    public string? Question { get; init; }
    public string? Answer { get; init; }
    public string? Note { get; init; }
}

public sealed record ChildTextsInput(Guid Id, TextsInput? Texts);

/// <summary>One locale of a record: its texts, address, review status, and the texts of its days,
/// FAQs (tours) or attractions (destinations), keyed by their ids.</summary>
public sealed record TranslationRequest(
    string? Version, string? Status, string? Slug, TextsInput? Texts,
    IReadOnlyList<ChildTextsInput>? Days, IReadOnlyList<ChildTextsInput>? Faqs, IReadOnlyList<ChildTextsInput>? Attractions);

public sealed record TourDayInput(Guid? Id, int DayNumber, Guid? OvernightDestinationId, IReadOnlyList<string>? Meals, IReadOnlyList<Guid>? AttractionIds, Guid? ImageId);
public sealed record TourFaqInput(Guid? Id);

public sealed record TourStructureRequest(
    string? Version, string? Code, string? Mode, int Days, int Nights, IReadOnlyList<string>? Themes, string? Difficulty,
    int MinTravellers, int MaxTravellers, Guid? StartDestinationId, Guid? EndDestinationId,
    IReadOnlyList<Guid>? DestinationIds, IReadOnlyList<Guid>? FestivalIds, Guid? CoverImageId, IReadOnlyList<Guid>? GalleryImageIds,
    bool Featured, int SortOrder, IReadOnlyList<TourDayInput>? Itinerary, IReadOnlyList<TourFaqInput>? Faqs);

public sealed record AttractionInput(Guid? Id, string? Kind, decimal? Latitude, decimal? Longitude, bool Unesco, Guid? ImageId);

public sealed record DestinationStructureRequest(
    string? Version, string? Region, decimal? Latitude, decimal? Longitude, IReadOnlyList<int>? BestMonths,
    Guid? CoverImageId, IReadOnlyList<Guid>? GalleryImageIds, bool Featured, int SortOrder, IReadOnlyList<AttractionInput>? Attractions);

public sealed record FestivalStructureRequest(
    string? Version, string? Code, string? Rule, int? EthiopianMonth, int? EthiopianDay, int? EasterOffsetDays, int StartOffsetDays, int LengthDays,
    IReadOnlyList<Guid>? DestinationIds, Guid? CoverImageId, IReadOnlyList<Guid>? GalleryImageIds, int SortOrder);

public sealed record PriceTierInput(int MinTravellers, int? MaxTravellers, int PriceCents);

public sealed record PricesRequest(string? Version, bool PriceOnRequest, IReadOnlyList<PriceTierInput>? Tiers, int? SingleSupplementCents, int? DepositPercent);

public sealed record CreateDepartureRequest(DateOnly? StartDate, int Seats, int PriceCents, string? Status, Guid? FestivalId, IReadOnlyDictionary<string, string>? Notes);

public sealed record UpdateDepartureRequest(string? Version, int Seats, int PriceCents, string? Status, string? CancelReason, Guid? FestivalId, IReadOnlyDictionary<string, string>? Notes);

public sealed record FestivalDateOverrideRequest(DateOnly? StartDate, DateOnly? EndDate, string? Note);

// ---- Staff responses -------------------------------------------------------------------------

public sealed record PublishProblem(string Code, string Message);
public sealed record PublishCheck(bool Ready, IReadOnlyList<PublishProblem> Problems);

/// <summary>A locale of a record: its review status, current address and former ones (which redirect).</summary>
public sealed record LocaleState(string Status, string? Slug, IReadOnlyList<string> FormerSlugs);

public sealed record RecordSummary(
    Guid Id, string Type, string? Heading, string? Code, string Status, IReadOnlyDictionary<string, string> Locales,
    string? Preview, bool Featured, int SortOrder, int? Days, string? Mode, DateTimeOffset UpdatedAtUtc);

public sealed record RecordDetail(
    Guid Id, string Type, string Status, string Version, string? Heading, IReadOnlyDictionary<string, LocaleState> Locales,
    IReadOnlyDictionary<string, Texts> Translations, object Structure, PublishCheck Publish,
    IReadOnlyDictionary<Guid, MediaImage> Images, DateTimeOffset? PublishedAtUtc, DateTimeOffset CreatedAtUtc, DateTimeOffset UpdatedAtUtc);

public sealed record TourDayView(Guid Id, int DayNumber, Guid? OvernightDestinationId, IReadOnlyList<string> Meals, IReadOnlyList<Guid> AttractionIds, Guid? ImageId, IReadOnlyDictionary<string, Texts> Translations);
public sealed record TourFaqView(Guid Id, int Position, IReadOnlyDictionary<string, Texts> Translations);
public sealed record PriceTierView(int MinTravellers, int? MaxTravellers, int PriceCents);
public sealed record PriceBand(int MinTravellers, int? MaxTravellers);
public sealed record PricesView(bool PriceOnRequest, IReadOnlyList<PriceTierView> Tiers, int? SingleSupplementCents, int? DepositPercent, IReadOnlyList<PriceBand> DefaultBands);

public sealed record TourStructureView(
    string Code, string Mode, int Days, int Nights, IReadOnlyList<string> Themes, string Difficulty, int MinTravellers, int MaxTravellers,
    Guid? StartDestinationId, Guid? EndDestinationId, IReadOnlyList<Guid> DestinationIds, IReadOnlyList<Guid> FestivalIds,
    Guid? CoverImageId, IReadOnlyList<Guid> GalleryImageIds, bool Featured, int SortOrder,
    IReadOnlyList<TourDayView> Itinerary, IReadOnlyList<TourFaqView> Faqs, PricesView Prices);

public sealed record AttractionView(Guid Id, string Kind, decimal? Latitude, decimal? Longitude, bool Unesco, Guid? ImageId, int SortOrder, IReadOnlyDictionary<string, Texts> Translations);

public sealed record DestinationStructureView(
    string? Region, decimal? Latitude, decimal? Longitude, IReadOnlyList<int> BestMonths, Guid? CoverImageId, IReadOnlyList<Guid> GalleryImageIds,
    bool Featured, int SortOrder, IReadOnlyList<AttractionView> Attractions);

public sealed record DateRange(DateOnly Start, DateOnly End);
public sealed record FestivalYearView(int Year, DateRange? Computed, DateRange? Override, string? Note, DateRange? Effective);

public sealed record FestivalStructureView(
    string Code, string Rule, int? EthiopianMonth, int? EthiopianDay, int? EasterOffsetDays, int StartOffsetDays, int LengthDays,
    IReadOnlyList<Guid> DestinationIds, Guid? CoverImageId, IReadOnlyList<Guid> GalleryImageIds, int SortOrder, IReadOnlyList<FestivalYearView> Dates);

public sealed record DepartureView(
    Guid Id, Guid TourId, string TourCode, string? TourTitle, DateOnly StartDate, DateOnly EndDate, int Seats, int SeatsHeld, int FreeSeats, bool Full,
    int PriceCents, string Status, string? CancelReason, Guid? FestivalId, IReadOnlyDictionary<string, string> Notes, string Version);

public sealed record SlugSuggestion(string Slug);

// ---- Public responses ------------------------------------------------------------------------

/// <summary>Where an old or archived address now lives. <c>Slug</c> null means the type's list page.</summary>
public sealed record PublicMoved(string Type, string? Slug, string Locale);
public sealed record PublicMovedResponse(PublicMoved Moved);

/// <summary>A link to a live record; a destination also gives its map point (for the tour route map).</summary>
public sealed record PublicLink(string Type, string Slug, string Name, decimal? Latitude = null, decimal? Longitude = null);
public sealed record PublicFrom(int PriceCents, int MinTravellers);
public sealed record PublicSeo(string Title, string? Description);

public sealed record PublicTourCard(
    Guid Id, string Slug, string Locale, string Title, string? Summary, int Days, int Nights, string Mode, IReadOnlyList<string> Themes, string Difficulty,
    bool PriceOnRequest, PublicFrom? From, MediaImage? Cover, IReadOnlyList<PublicLink> Destinations, IReadOnlyList<PublicLink> Festivals,
    bool Featured, DateOnly? NextDeparture);

public sealed record PublicFacet(string Key, string? Name, int Count);
public sealed record PublicTourFacets(IReadOnlyList<PublicFacet> Destinations, IReadOnlyList<PublicFacet> Themes, IReadOnlyList<PublicFacet> Festivals, int MinDays, int MaxDays);
public sealed record PublicTourList(string Locale, IReadOnlyList<PublicTourCard> Items, PublicTourFacets Facets);

public sealed record PublicAttraction(string Name, string? Description, string Kind, bool Unesco, decimal? Latitude, decimal? Longitude, MediaImage? Image);
public sealed record PublicDay(int DayNumber, string? Title, string? Description, PublicLink? Overnight, IReadOnlyList<string> Meals, IReadOnlyList<PublicAttraction> Attractions, MediaImage? Image);
public sealed record PublicFaq(string Question, string Answer);
public sealed record PublicPrices(bool OnRequest, IReadOnlyList<PriceTierView> Tiers, PublicFrom? From, int? SingleSupplementCents);
public sealed record PublicDeparture(Guid Id, DateOnly StartDate, DateOnly EndDate, int PriceCents, string Status, int FreeSeats, bool Full, string? Note, PublicLink? Festival);

public sealed record PublicTour(
    Guid Id, string Slug, string Locale, IReadOnlyDictionary<string, string> Alternates, string Title, string? Summary, string? Body,
    IReadOnlyList<string> Highlights, IReadOnlyList<string> Includes, IReadOnlyList<string> Excludes, string? MeetingPoint, PublicSeo Seo,
    string Mode, int Days, int Nights, IReadOnlyList<string> Themes, string Difficulty, int MinTravellers, int MaxTravellers,
    PublicLink? Start, PublicLink? End, IReadOnlyList<PublicLink> Destinations, IReadOnlyList<PublicLink> Festivals,
    IReadOnlyList<PublicDay> Itinerary, IReadOnlyList<PublicFaq> Faqs, PublicPrices Prices, IReadOnlyList<PublicDeparture> Departures,
    MediaImage? Cover, IReadOnlyList<MediaImage> Gallery, DateTimeOffset? PublishedAtUtc, DateTimeOffset UpdatedAtUtc);

public sealed record PublicDestinationCard(Guid Id, string Slug, string Locale, string Name, string? Summary, string? Region, IReadOnlyList<int> BestMonths, MediaImage? Cover, bool Featured);

public sealed record PublicDestination(
    Guid Id, string Slug, string Locale, IReadOnlyDictionary<string, string> Alternates, string Name, string? Summary, string? Body, IReadOnlyList<string> Highlights,
    PublicSeo Seo, string? Region, decimal? Latitude, decimal? Longitude, IReadOnlyList<int> BestMonths, IReadOnlyList<PublicAttraction> Attractions,
    IReadOnlyList<PublicTourCard> Tours, MediaImage? Cover, IReadOnlyList<MediaImage> Gallery, DateTimeOffset UpdatedAtUtc);

public sealed record PublicFestivalCard(Guid Id, string Slug, string Locale, string Name, string? Summary, IReadOnlyList<DateRange> Dates, MediaImage? Cover);

public sealed record PublicFestival(
    Guid Id, string Slug, string Locale, IReadOnlyDictionary<string, string> Alternates, string Name, string? Summary, string? Body, IReadOnlyList<string> Highlights,
    PublicSeo Seo, IReadOnlyList<DateRange> Dates, IReadOnlyList<PublicLink> Destinations, IReadOnlyList<PublicTourCard> Tours,
    IReadOnlyList<PublicDepartureWithTour> Departures, MediaImage? Cover, IReadOnlyList<MediaImage> Gallery, DateTimeOffset UpdatedAtUtc);

public sealed record PublicDepartureWithTour(PublicLink Tour, PublicDeparture Departure);

public sealed record PublicSitemapEntry(string Type, string Slug, IReadOnlyDictionary<string, string> Alternates, DateTimeOffset UpdatedAtUtc, IReadOnlyList<Guid> ImageIds, IReadOnlyList<string> Images);
