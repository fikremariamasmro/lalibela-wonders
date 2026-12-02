using System.Globalization;
using LalibelaWonders.Modules.Bookings.Contracts;
using LalibelaWonders.Modules.Bookings.Persistence.Entities;
using LalibelaWonders.Shared.Auth;

namespace LalibelaWonders.Modules.Bookings.Infrastructure;

/// <summary>Bookings as the admin sees them, with the actions the caller may take now.</summary>
internal sealed class BookingViews(IStaffNames names)
{
    public async Task<IReadOnlyList<BookingSummary>> SummariesAsync(IReadOnlyList<Booking> rows, CancellationToken ct)
    {
        var found = await names.FindAsync([.. rows.Select(b => b.AssignedTo).OfType<Guid>().Distinct()], ct);
        return [.. rows.Select(b => new BookingSummary(b.Id, b.Reference, b.Status, b.Source, b.TourTitle, b.Name, b.Email, b.Country, b.Locale, b.StartDate, b.Adults, b.Children,
            b.TotalCents, b.PaidCents, b.AssignedTo, b.AssignedTo is { } a ? found.GetValueOrDefault(a)?.Name : null, b.CreatedAtUtc, b.UpdatedAtUtc, b.EndDate))];
    }

    public async Task<BookingDetail> DetailAsync(Caller caller, Booking b, CancellationToken ct)
    {
        var ids = b.Quotes.Select(q => q.SentBy).Concat(b.History.Select(h => h.By)).Append(b.AssignedTo).OfType<Guid>().Distinct().ToList();
        var found = await names.FindAsync(ids, ct);
        string? Name(Guid? id) => id is { } g ? found.GetValueOrDefault(g)?.Name : null;
        return new BookingDetail(b.Id, b.Reference, b.Status, b.Source, b.TourId, b.TourCode, b.TourTitle, b.Name, b.Email, b.Phone, b.Country, b.Locale,
            b.StartDate, b.EndDate, b.FlexibleDates, b.Adults, b.Children, b.Message, b.Interests, b.Destinations, b.Days, b.Budget, b.Comfort, b.AssignedTo, Name(b.AssignedTo),
            b.TotalCents, b.DepositCents, b.PaidCents, b.CancelReason,
            [.. b.Quotes.OrderByDescending(q => q.Number).Select(q => new QuoteDto(q.Id, q.Number, q.StartDate, q.EndDate, q.Adults, q.Children, q.TotalCents, q.DepositPercent, q.DepositCents,
                q.ValidUntil, q.Note, q.SentAtUtc, Name(q.SentBy), [.. q.Lines.OrderBy(l => l.Position).Select(l => new QuoteLineDto(l.Description, l.Quantity, l.UnitCents, l.TotalCents))]))],
            [.. b.Travellers.OrderBy(t => t.Position).Select(t => new TravellerDto(t.Id, t.Name, t.Nationality, t.BirthDate, t.Dietary, t.Notes))],
            [.. b.History.OrderByDescending(h => h.AtUtc).Select(h => new StatusChangeDto(h.FromStatus, h.ToStatus, h.Reason, Name(h.By), h.AtUtc))],
            Actions(caller, b), b.Version.ToString(CultureInfo.InvariantCulture), b.CreatedAtUtc, b.UpdatedAtUtc);
    }

    /// <summary>What the caller can do with the booking now: the buttons the admin shows.</summary>
    private static List<string> Actions(Caller caller, Booking b)
    {
        var manage = caller.HasPermission(BookingsPermissionCodes.Manage);
        var actions = new List<string>();
        if (caller.HasPermission(BookingsPermissionCodes.Quote) && b.Status is BookingStatus.Enquiry or BookingStatus.Quoted) actions.Add("quote");
        if (manage && b.Status == BookingStatus.DepositPaid) actions.Add("confirm");
        if (manage && b.Status == BookingStatus.Enquiry) actions.Add("decline");
        if (manage && b.Status is BookingStatus.Quoted or BookingStatus.DepositPaid or BookingStatus.Confirmed) actions.Add("cancel");
        if (manage && b.Status == BookingStatus.Confirmed && b.EndDate is { } end && end < DateOnly.FromDateTime(DateTime.UtcNow)) actions.Add("complete");
        if (manage && b.Status is not (BookingStatus.Completed or BookingStatus.Cancelled or BookingStatus.Declined)) actions.Add("edit");
        return actions;
    }
}
