using LalibelaWonders.Modules.Bookings.Contracts;
using LalibelaWonders.Modules.Bookings.Infrastructure;
using LalibelaWonders.Modules.Bookings.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Catalog;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Http;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Bookings.Commands;

/// <summary>Enquiries: from the tours site, or added by staff after a WhatsApp message or a call (docs/modules/bookings/workflows.md).</summary>
internal sealed class EnquiryCommandHandlers(BookingStore store, BookingNotifier notify, ICatalogLookup catalog, ITurnstile turnstile)
{
    private const int PerEmailPerHour = 5;

    public async Task<IResult> SubmitAsync(EnquiryRequest request, string? remoteIp, CancellationToken ct)
    {
        // A robot filled in the hidden field: answer as if it worked, store nothing.
        if (!string.IsNullOrEmpty(request.Website)) return ApiResults.Created(new EnquiryReceived("LW-0000-0000"), "Thank you.");
        if (!await turnstile.VerifyAsync(request.Turnstile, remoteIp, ct))
            return ApiResults.Validation("Please confirm you're not a robot.", new Dictionary<string, string[]> { ["turnstile"] = ["Please confirm you're not a robot."] });
        var errors = EnquiryRules.Check(request, store.Today, consentNeeded: true);
        if (errors.Count > 0) return ApiResults.Validation("Please check the highlighted fields.", errors);
        var email = request.Email!.Trim();
        var since = store.Now.AddHours(-1);
        if (await store.Db.Bookings.CountAsync(b => b.Email == email && b.CreatedAtUtc >= since, ct) >= PerEmailPerHour)
            return ApiResults.Conflict("We already have several enquiries from you in the last hour. We'll answer soon; for anything urgent, message us on WhatsApp.");
        var source = request.Source == "builder" ? BookingSources.WebBuilder : request.TourId is null && request.TourSlug is null ? BookingSources.WebContact : BookingSources.WebTour;
        var booking = await CreateAsync(request, source, null, ct);
        store.Db.Audit(null, BookingsAuditActions.EnquiryReceived, "booking", booking.Id.ToString(), AuditEntries.Details(new { booking.Reference, booking.Source, booking.TourCode, booking.Locale }));
        notify.Traveller(booking, BookingsNotifications.EnquiryReceived, new() { ["tour"] = BookingNotifier.TourText(booking, booking.Locale) });
        await notify.StaffAsync(BookingsPermissionCodes.View, BookingsNotifications.EnquiryNew, new()
        {
            ["reference"] = booking.Reference, ["name"] = booking.Name, ["tour"] = BookingNotifier.TourText(booking, "en"),
            ["dates"] = BookingNotifier.Dates(booking, "en"), ["party"] = BookingNotifier.PartyText(booking, "en"), ["link"] = notify.AdminLink(booking),
        }, ct);
        await store.Db.SaveChangesAsync(ct);
        return ApiResults.Created(new EnquiryReceived(booking.Reference), "Thank you: we have your enquiry.");
    }

    public async Task<IResult> AddAsync(Caller caller, EnquiryRequest request, CancellationToken ct)
    {
        if (!caller.HasPermission(BookingsPermissionCodes.Manage)) return ApiResults.Forbidden();
        var errors = EnquiryRules.Check(request, store.Today, consentNeeded: false);
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);
        var booking = await CreateAsync(request, BookingSources.Staff, caller.UserId, ct);
        booking.AssignedTo = caller.UserId;
        store.Db.Audit(caller.UserId, BookingsAuditActions.EnquiryAdded, "booking", booking.Id.ToString(), AuditEntries.Details(new { booking.Reference, booking.TourCode }));
        await store.Db.SaveChangesAsync(ct);
        return ApiResults.Created(new EnquiryReceived(booking.Reference) , $"Added as {booking.Reference}.");
    }

    private async Task<Booking> CreateAsync(EnquiryRequest r, string source, Guid? by, CancellationToken ct)
    {
        var tour = r.TourId is not null || EnquiryRules.Blank(r.TourSlug) is not null ? await catalog.TourPricingAsync(r.TourId, EnquiryRules.Blank(r.TourSlug), ct) : null;
        if (tour is not null && !tour.Published && by is null) tour = null;
        var locale = r.Locale!;
        var booking = new Booking
        {
            Id = Guid.CreateVersion7(), Reference = await store.NextReferenceAsync(ct), Status = BookingStatus.Enquiry, Source = source,
            TourId = tour?.Id, TourCode = tour?.Code, TourTitle = tour is null ? null : tour.Titles.GetValueOrDefault(locale) ?? tour.Titles.GetValueOrDefault("en"),
            Name = r.Name!.Trim(), Email = r.Email!.Trim(), Phone = EnquiryRules.Blank(r.Phone), Country = EnquiryRules.Blank(r.Country)?.ToUpperInvariant(), Locale = locale,
            StartDate = r.StartDate, EndDate = r.StartDate is { } s && (tour?.Days ?? r.Days) is { } length ? s.AddDays(length - 1) : null, FlexibleDates = r.FlexibleDates,
            Adults = r.Adults, Children = r.Children, Message = EnquiryRules.Blank(r.Message), Interests = [.. (r.Interests ?? []).Distinct()],
            Destinations = [.. (r.Destinations ?? []).Distinct()], Days = r.Days, Budget = r.Budget, Comfort = r.Comfort,
            ConsentAtUtc = r.Consent ? store.Now : null, CreatedAtUtc = store.Now, UpdatedAtUtc = store.Now,
        };
        store.Db.Bookings.Add(booking);
        store.Db.StatusChanges.Add(new StatusChange { Id = Guid.CreateVersion7(), BookingId = booking.Id, FromStatus = null, ToStatus = BookingStatus.Enquiry, By = by, AtUtc = store.Now });
        return booking;
    }
}
