namespace LalibelaWonders.Modules.Bookings.Persistence.Entities;

/// <summary>One traveller's request, from the first message to the end of the trip (docs/modules/bookings/domain-model.md).</summary>
public sealed class Booking
{
    public Guid Id { get; set; }
    public string Reference { get; set; } = string.Empty;
    public string Status { get; set; } = BookingStatus.Enquiry;
    public string Source { get; set; } = BookingSources.WebContact;
    public Guid? TourId { get; set; }
    public string? TourCode { get; set; }
    public string? TourTitle { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? Country { get; set; }
    public string Locale { get; set; } = "en";
    public DateOnly? StartDate { get; set; }
    public DateOnly? EndDate { get; set; }
    public bool FlexibleDates { get; set; }
    public int Adults { get; set; } = 2;
    public int Children { get; set; }
    public string? Message { get; set; }
    public List<string> Interests { get; set; } = [];
    /// <summary>From the trip builder: the destinations chosen (catalog ids), how many days, budget per person and comfort.</summary>
    public List<Guid> Destinations { get; set; } = [];
    public int? Days { get; set; }
    public string? Budget { get; set; }
    public string? Comfort { get; set; }
    public Guid? AssignedTo { get; set; }
    public int TotalCents { get; set; }
    public int DepositCents { get; set; }
    public int PaidCents { get; set; }
    public string? CancelReason { get; set; }
    public DateTimeOffset? ConsentAtUtc { get; set; }
    public DateOnly? BalanceRemindedOn { get; set; }
    public DateTimeOffset? ReviewRequestedAtUtc { get; set; }
    /// <summary>SHA-256 of the token in the review email's link; the link works until it expires or is used.</summary>
    public string? ReviewTokenHash { get; set; }
    public DateTimeOffset? ReviewTokenExpiresAtUtc { get; set; }
    public DateOnly? TomorrowNotifiedOn { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public uint Version { get; set; }

    public List<Quote> Quotes { get; set; } = [];
    public List<Traveller> Travellers { get; set; } = [];
    public List<StatusChange> History { get; set; } = [];

    public int Party => Adults + Children;
}

public sealed class Quote
{
    public Guid Id { get; set; }
    public Guid BookingId { get; set; }
    public int Number { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public int Adults { get; set; }
    public int Children { get; set; }
    public int TotalCents { get; set; }
    public int DepositPercent { get; set; }
    public int DepositCents { get; set; }
    public DateOnly ValidUntil { get; set; }
    public string? Note { get; set; }
    public DateTimeOffset SentAtUtc { get; set; }
    public Guid? SentBy { get; set; }
    public List<QuoteLine> Lines { get; set; } = [];
}

public sealed class QuoteLine
{
    public Guid Id { get; set; }
    public Guid QuoteId { get; set; }
    public int Position { get; set; }
    public string Description { get; set; } = string.Empty;
    public int Quantity { get; set; } = 1;
    public int UnitCents { get; set; }
    public int TotalCents { get; set; }
}

public sealed class Traveller
{
    public Guid Id { get; set; }
    public Guid BookingId { get; set; }
    public int Position { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Nationality { get; set; }
    public DateOnly? BirthDate { get; set; }
    public string? Dietary { get; set; }
    public string? Notes { get; set; }
}

public sealed class StatusChange
{
    public Guid Id { get; set; }
    public Guid BookingId { get; set; }
    public string? FromStatus { get; set; }
    public string ToStatus { get; set; } = string.Empty;
    public string? Reason { get; set; }
    public Guid? By { get; set; }
    public DateTimeOffset AtUtc { get; set; }
}

/// <summary>The last reference number given out in a month ("2612").</summary>
public sealed class ReferenceCounter
{
    public string Month { get; set; } = string.Empty;
    public int Last { get; set; }
}

/// <summary>A traveller's word on their trip (docs/modules/bookings/domain-model.md#reviews).</summary>
public sealed class Review
{
    public Guid Id { get; set; }
    public Guid? BookingId { get; set; }
    public Guid? TourId { get; set; }
    public string? TourTitle { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public string? Country { get; set; }
    public string Locale { get; set; } = "en";
    public int Rating { get; set; }
    public string? Title { get; set; }
    public string Text { get; set; } = string.Empty;
    public string Status { get; set; } = ReviewStatus.Pending;
    public string Source { get; set; } = ReviewSources.Guest;
    public string? SourceNote { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public DateTimeOffset? PublishedAtUtc { get; set; }
    public Guid? ModeratedBy { get; set; }
    public uint Version { get; set; }
}
