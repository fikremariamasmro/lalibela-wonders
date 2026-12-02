using LalibelaWonders.Modules.Bookings.Contracts;
using LalibelaWonders.Modules.Bookings.Infrastructure;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Catalog;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Localization;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Bookings.Queries;

/// <summary>Enquiries and bookings for the admin. Need <see cref="BookingsPermissionCodes.View"/>.</summary>
internal sealed class BookingQueryHandlers(BookingStore store, BookingViews views, ICatalogLookup catalog)
{
    public async Task<IResult> ListAsync(Caller caller, string? status, string? search, int? page, int? pageSize, string? sort, DateOnly? from, DateOnly? to, CancellationToken ct)
    {
        if (!caller.HasPermission(BookingsPermissionCodes.View)) return ApiResults.Forbidden();
        if (search?.Length > 100) return ApiResults.Validation("Search is limited to 100 characters.");
        var q = store.Db.Bookings.AsNoTracking().AsQueryable();
        q = status switch
        {
            null or "" => q,
            "open" => q.Where(b => BookingStatus.Open.Contains(b.Status)),
            "booked" => q.Where(b => b.Status == BookingStatus.DepositPaid || b.Status == BookingStatus.Confirmed || b.Status == BookingStatus.Completed),
            _ => q.Where(b => b.Status == status),
        };
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = $"%{search.Trim().ToLowerInvariant().Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_")}%";
            q = q.Where(b => EF.Functions.Like(b.Reference.ToLower(), s, "\\") || EF.Functions.Like(b.Name.ToLower(), s, "\\") || EF.Functions.Like(b.Email.ToLower(), s, "\\")
                || EF.Functions.Like((b.TourTitle ?? "").ToLower(), s, "\\"));
        }
        // A calendar's range: trips that overlap it (a trip without an end date counts on its first day).
        if (from is { } f && to is { } t)
        {
            if (t < f || t.DayNumber - f.DayNumber > 62) return ApiResults.Validation("A range of up to two months, from before to.");
            q = q.Where(b => b.StartDate != null && b.StartDate <= t && (b.EndDate ?? b.StartDate) >= f);
        }
        var total = await q.CountAsync(ct);
        var size = Math.Clamp(pageSize ?? 25, 1, from is null ? 100 : 300);
        q = sort switch { "start" => q.OrderBy(b => b.StartDate == null).ThenBy(b => b.StartDate), "oldest" => q.OrderBy(b => b.CreatedAtUtc), _ => q.OrderByDescending(b => b.CreatedAtUtc) };
        var rows = await q.Skip((Math.Max(1, page ?? 1) - 1) * size).Take(size).ToListAsync(ct);
        return ApiResults.Ok(new BookingPage(await views.SummariesAsync(rows, ct), total));
    }

    public async Task<IResult> CountsAsync(Caller caller, CancellationToken ct)
    {
        if (!caller.HasPermission(BookingsPermissionCodes.View)) return ApiResults.Forbidden();
        var byStatus = await store.Db.Bookings.AsNoTracking().GroupBy(b => b.Status).Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.Count, ct);
        var dayStart = new DateTimeOffset(store.Today.ToDateTime(TimeOnly.MinValue), TimeSpan.FromHours(3)).ToUniversalTime();
        var newToday = await store.Db.Bookings.AsNoTracking().CountAsync(b => b.CreatedAtUtc >= dayStart, ct);
        var horizon = store.Today.AddDays(30);
        var departures = await store.Db.Bookings.AsNoTracking().CountAsync(b => (b.Status == BookingStatus.Confirmed || b.Status == BookingStatus.DepositPaid)
            && b.StartDate >= store.Today && b.StartDate <= horizon, ct);
        return ApiResults.Ok(new BookingCounts(byStatus, newToday, departures, byStatus.GetValueOrDefault(BookingStatus.Enquiry) + byStatus.GetValueOrDefault(BookingStatus.Quoted)));
    }

    public async Task<IResult> GetAsync(Caller caller, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(BookingsPermissionCodes.View)) return ApiResults.Forbidden();
        var b = await store.FindAsync(id, tracking: false, ct);
        return b is null ? ApiResults.NotFound(BookingStore.NotFound) : ApiResults.Ok(await views.DetailAsync(caller, b, ct));
    }

    /// <summary>A first quote from the tour's prices for the party: the per-person price × travellers, and the tour's deposit.</summary>
    public async Task<IResult> QuoteDraftAsync(Caller caller, Guid id, Guid? tourId, int? adults, int? children, CancellationToken ct)
    {
        if (!caller.HasPermission(BookingsPermissionCodes.View)) return ApiResults.Forbidden();
        var b = await store.FindAsync(id, tracking: false, ct);
        if (b is null) return ApiResults.NotFound(BookingStore.NotFound);
        var a = Math.Clamp(adults ?? b.Adults, 1, 30);
        var c = Math.Clamp(children ?? b.Children, 0, 20);
        var tour = await catalog.TourPricingAsync(tourId ?? b.TourId, null, ct);
        if (tour is null) return ApiResults.Ok(new QuoteDraft(null, null, 1, [new QuoteLineDto("Private tour", a + c, 0, 0)], 30, true));
        var title = tour.Titles.GetValueOrDefault(Locales.Default) ?? tour.Code;
        var price = tour.PriceFor(a + c);
        var lines = new List<QuoteLineDto> { new($"{title} ({tour.Days} days), per person", a + c, price ?? 0, (price ?? 0) * (a + c)) };
        return ApiResults.Ok(new QuoteDraft(tour.Id, title, tour.Days, lines, tour.DepositPercent ?? 30, tour.PriceOnRequest || price is null));
    }
}
