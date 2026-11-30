using System.Text.Json.Serialization;

namespace LalibelaWonders.Modules.Catalog.Persistence.Entities;

/// <summary>One locale's texts for any Catalog row (docs/modules/catalog/data-model.md#translations-column).
/// Each row type uses some of the fields; unused ones stay null and aren't stored. <see cref="Status"/>
/// is set only on records with their own page (tours, destinations, festivals).</summary>
public sealed record Texts
{
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Status { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Title { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Name { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Summary { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Body { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public List<string>? Highlights { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public List<string>? Includes { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public List<string>? Excludes { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? MeetingPoint { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? SeoTitle { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? SeoDescription { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Description { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Question { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Answer { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Note { get; init; }

    /// <summary>The record's heading: a tour's title, a destination's or festival's name.</summary>
    [JsonIgnore] public string? Heading => Title ?? Name;
}

/// <summary>A tour, destination or festival: a record with its own page, status and translations.</summary>
public interface ICatalogRecord
{
    Guid Id { get; }
    string Status { get; set; }
    Dictionary<string, Texts> Translations { get; set; }
    Guid? CoverImageId { get; }
    List<Guid> GalleryImageIds { get; }
    DateTimeOffset? PublishedAtUtc { get; set; }
    DateTimeOffset UpdatedAtUtc { get; set; }
    uint Version { get; }
}

public sealed class Destination : ICatalogRecord
{
    public Guid Id { get; set; }
    public string? Region { get; set; }
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public List<short> BestMonths { get; set; } = [];
    public Guid? CoverImageId { get; set; }
    public List<Guid> GalleryImageIds { get; set; } = [];
    public bool Featured { get; set; }
    public int SortOrder { get; set; }
    public string Status { get; set; } = RecordStatus.Draft;
    public Dictionary<string, Texts> Translations { get; set; } = [];
    public DateTimeOffset? PublishedAtUtc { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public uint Version { get; set; }

    public List<Attraction> Attractions { get; set; } = [];
}

public sealed class Attraction
{
    public Guid Id { get; set; }
    public Guid DestinationId { get; set; }
    public string Kind { get; set; } = "other";
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public bool Unesco { get; set; }
    public Guid? ImageId { get; set; }
    public int SortOrder { get; set; }
    public Dictionary<string, Texts> Translations { get; set; } = [];
}

public sealed class Tour : ICatalogRecord
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Mode { get; set; } = TourModes.Private;
    public int Days { get; set; } = 1;
    public int Nights { get; set; }
    public List<string> Themes { get; set; } = [];
    public string Difficulty { get; set; } = "moderate";
    public int MinTravellers { get; set; } = 1;
    public int MaxTravellers { get; set; } = 12;
    public Guid? StartDestinationId { get; set; }
    public Guid? EndDestinationId { get; set; }
    public bool PriceOnRequest { get; set; }
    public int? SingleSupplementCents { get; set; }
    public int? DepositPercent { get; set; }
    public Guid? CoverImageId { get; set; }
    public List<Guid> GalleryImageIds { get; set; } = [];
    public bool Featured { get; set; }
    public int SortOrder { get; set; }
    public string Status { get; set; } = RecordStatus.Draft;
    public Dictionary<string, Texts> Translations { get; set; } = [];
    public DateTimeOffset? PublishedAtUtc { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public uint Version { get; set; }

    public List<TourDestination> Destinations { get; set; } = [];
    public List<TourFestival> Festivals { get; set; } = [];
    public List<TourDay> Itinerary { get; set; } = [];
    public List<TourFaq> Faqs { get; set; } = [];
    public List<PriceTier> PriceTiers { get; set; } = [];
}

public sealed class TourDestination
{
    public Guid TourId { get; set; }
    public Guid DestinationId { get; set; }
    public int Position { get; set; }
}

public sealed class TourFestival
{
    public Guid TourId { get; set; }
    public Guid FestivalId { get; set; }
}

public sealed class TourDay
{
    public Guid Id { get; set; }
    public Guid TourId { get; set; }
    public int DayNumber { get; set; }
    public Guid? OvernightDestinationId { get; set; }
    public List<string> Meals { get; set; } = [];
    public List<Guid> AttractionIds { get; set; } = [];
    public Guid? ImageId { get; set; }
    public Dictionary<string, Texts> Translations { get; set; } = [];
}

public sealed class TourFaq
{
    public Guid Id { get; set; }
    public Guid TourId { get; set; }
    public int Position { get; set; }
    public Dictionary<string, Texts> Translations { get; set; } = [];
}

public sealed class PriceTier
{
    public Guid Id { get; set; }
    public Guid TourId { get; set; }
    public int MinTravellers { get; set; }

    /// <summary>Null on the last tier: "and up".</summary>
    public int? MaxTravellers { get; set; }
    public int PriceCents { get; set; }
}

public sealed class Departure
{
    public Guid Id { get; set; }
    public Guid TourId { get; set; }
    public DateOnly StartDate { get; set; }
    public int Seats { get; set; }
    public int SeatsHeld { get; set; }
    public int PriceCents { get; set; }
    public string Status { get; set; } = DepartureStatus.Open;
    public string? CancelReason { get; set; }
    public Guid? FestivalId { get; set; }
    public Dictionary<string, Texts> Translations { get; set; } = [];
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public uint Version { get; set; }

    public int FreeSeats => Math.Max(0, Seats - SeatsHeld);
}

/// <summary>Who holds a departure's seats. Rows arrive with Bookings (Phase 1.4).</summary>
public sealed class SeatHold
{
    public Guid Id { get; set; }
    public Guid DepartureId { get; set; }
    public string Reference { get; set; } = string.Empty;
    public int Seats { get; set; }
    public DateTimeOffset HeldAtUtc { get; set; }
    public DateTimeOffset? ReleasedAtUtc { get; set; }
}

public sealed class Festival : ICatalogRecord
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Rule { get; set; } = FestivalRules.Ethiopian;
    public int? EthiopianMonth { get; set; }
    public int? EthiopianDay { get; set; }
    public int? EasterOffsetDays { get; set; }
    public int StartOffsetDays { get; set; }
    public int LengthDays { get; set; } = 1;
    public List<Guid> DestinationIds { get; set; } = [];
    public Guid? CoverImageId { get; set; }
    public List<Guid> GalleryImageIds { get; set; } = [];
    public int SortOrder { get; set; }
    public string Status { get; set; } = RecordStatus.Draft;
    public Dictionary<string, Texts> Translations { get; set; } = [];
    public DateTimeOffset? PublishedAtUtc { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public uint Version { get; set; }

    public List<FestivalDateOverride> DateOverrides { get; set; } = [];
}

public sealed class FestivalDateOverride
{
    public Guid FestivalId { get; set; }
    public int GregorianYear { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public string? Note { get; set; }
}

/// <summary>A record's address in one locale. Former ones (<see cref="IsCurrent"/> false) answer 301.</summary>
public sealed class Slug
{
    public Guid Id { get; set; }
    public string EntityType { get; set; } = string.Empty;
    public Guid EntityId { get; set; }
    public string Locale { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public bool IsCurrent { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
}
