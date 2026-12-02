namespace LalibelaWonders.Modules.Bookings.Contracts;

public sealed record EnquiryRequest(
    string? Name, string? Email, string? Phone, string? Country, string? Locale, string? TourSlug, Guid? TourId, DateOnly? StartDate, bool FlexibleDates,
    int Adults, int Children, string? Message, IReadOnlyList<string>? Interests, bool Consent, string? Website, string? Source = null,
    IReadOnlyList<Guid>? Destinations = null, int? Days = null, string? Budget = null, string? Comfort = null, string? Turnstile = null);

public sealed record UpdateBookingRequest(
    string? Version, string? Name, string? Email, string? Phone, string? Country, string? Locale, DateOnly? StartDate, bool FlexibleDates,
    int Adults, int Children, string? Message, Guid? AssignedTo);

public sealed record QuoteLineInput(string? Description, int Quantity, int UnitCents);
public sealed record SendQuoteRequest(string? Version, Guid? TourId, DateOnly? StartDate, DateOnly? EndDate, int Adults, int Children,
    IReadOnlyList<QuoteLineInput>? Lines, int DepositPercent, DateOnly? ValidUntil, string? Note);

public sealed record ReasonRequest(string? Version, string? Reason);
public sealed record VersionRequest(string? Version);

public sealed record TravellerInput(string? Name, string? Nationality, DateOnly? BirthDate, string? Dietary, string? Notes);
public sealed record TravellersRequest(string? Version, IReadOnlyList<TravellerInput>? Travellers);

// ---- Responses ------------------------------------------------------------------------------------

public sealed record BookingSummary(
    Guid Id, string Reference, string Status, string Source, string? TourTitle, string Name, string Email, string? Country, string Locale,
    DateOnly? StartDate, int Adults, int Children, int TotalCents, int PaidCents, Guid? AssignedTo, string? AssignedName, DateTimeOffset CreatedAtUtc, DateTimeOffset UpdatedAtUtc,
    DateOnly? EndDate = null);
public sealed record BookingPage(IReadOnlyList<BookingSummary> Items, int Total);

public sealed record QuoteLineDto(string Description, int Quantity, int UnitCents, int TotalCents);
public sealed record QuoteDto(Guid Id, int Number, DateOnly StartDate, DateOnly EndDate, int Adults, int Children, int TotalCents, int DepositPercent, int DepositCents,
    DateOnly ValidUntil, string? Note, DateTimeOffset SentAtUtc, string? SentByName, IReadOnlyList<QuoteLineDto> Lines);
public sealed record TravellerDto(Guid Id, string Name, string? Nationality, DateOnly? BirthDate, string? Dietary, string? Notes);
public sealed record StatusChangeDto(string? From, string To, string? Reason, string? ByName, DateTimeOffset AtUtc);

public sealed record BookingDetail(
    Guid Id, string Reference, string Status, string Source, Guid? TourId, string? TourCode, string? TourTitle,
    string Name, string Email, string? Phone, string? Country, string Locale, DateOnly? StartDate, DateOnly? EndDate, bool FlexibleDates,
    int Adults, int Children, string? Message, IReadOnlyList<string> Interests, IReadOnlyList<Guid> Destinations, int? Days, string? Budget, string? Comfort,
    Guid? AssignedTo, string? AssignedName,
    int TotalCents, int DepositCents, int PaidCents, string? CancelReason, IReadOnlyList<QuoteDto> Quotes, IReadOnlyList<TravellerDto> Travellers,
    IReadOnlyList<StatusChangeDto> History, IReadOnlyList<string> Actions, string Version, DateTimeOffset CreatedAtUtc, DateTimeOffset UpdatedAtUtc);

public sealed record QuoteDraft(Guid? TourId, string? TourTitle, int Days, IReadOnlyList<QuoteLineDto> Lines, int DepositPercent, bool PriceOnRequest);
public sealed record BookingCounts(IReadOnlyDictionary<string, int> ByStatus, int NewToday, int DeparturesNext30Days, int OpenEnquiries);
public sealed record EnquiryReceived(string Reference);

// ---- Reviews ------------------------------------------------------------------------------------

public sealed record SubmitReviewRequest(string? Token, int Rating, string? Title, string? Text, string? DisplayName, string? Country, bool Consent, string? Website, string? Turnstile = null);
public sealed record AddReviewRequest(Guid? TourId, int Rating, string? Title, string? Text, string? DisplayName, string? Country, string? Locale, string? SourceNote);
public sealed record ModerateReviewRequest(string? Version, string? Status, string? DisplayName, string? Title, string? Text);

public sealed record ReviewLinkDto(string DisplayName, string? TourTitle, string Locale, string? Country);
public sealed record ReviewDto(
    Guid Id, Guid? BookingId, string? BookingReference, Guid? TourId, string? TourTitle, string DisplayName, string? Country, string Locale, int Rating,
    string? Title, string Text, string Status, string Source, string? SourceNote, DateTimeOffset CreatedAtUtc, DateTimeOffset? PublishedAtUtc,
    string? ModeratedByName, string Version);
public sealed record ReviewPage(IReadOnlyList<ReviewDto> Items, int Total, IReadOnlyDictionary<string, int> Counts);
public sealed record PublicReview(string DisplayName, string? Country, int Rating, string? Title, string Text, string Locale, DateTimeOffset PublishedAtUtc, string? TourTitle, string? TourSlug);
public sealed record PublicReviewList(IReadOnlyList<PublicReview> Items, int Count, decimal Average);
