using System.Globalization;
using LalibelaWonders.Modules.Bookings.Commands;
using LalibelaWonders.Modules.Bookings.Contracts;
using LalibelaWonders.Modules.Bookings.Infrastructure;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Catalog;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Localization;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Bookings.Queries;

/// <summary>Reviews for the sites (published only) and for staff (all, to moderate).</summary>
internal sealed class ReviewQueryHandlers(BookingStore store, ICatalogLookup catalog, IStaffNames names)
{
    /// <summary>The trip a review link is for: 404 for a link we never made, 410 for one used or expired.</summary>
    public async Task<IResult> LinkAsync(string token, CancellationToken ct)
    {
        if (!ReviewTokens.LooksValid(token)) return ApiResults.NotFound("No such review link.");
        var hash = ReviewTokens.Hash(token);
        var b = await store.Db.Bookings.AsNoTracking().FirstOrDefaultAsync(x => x.ReviewTokenHash == hash, ct);
        if (b is null || b.ReviewTokenExpiresAtUtc < store.Now) return Results.Json(new { success = false, message = "This review link has been used or has expired.", code = "gone" }, statusCode: 410);
        return ApiResults.Ok(new ReviewLinkDto(ReviewCommandHandlers.ShortName(b.Name), b.TourTitle, b.Locale, b.Country));
    }

    /// <summary>Published reviews, newest first, for one tour or all; with how many there are and their average.</summary>
    public async Task<IResult> PublicListAsync(string? tour, string? locale, int? limit, CancellationToken ct)
    {
        var l = Locales.IsLaunch(locale) ? locale! : Locales.Default;
        var q = store.Db.Reviews.AsNoTracking().Where(r => r.Status == ReviewStatus.Published);
        if (!string.IsNullOrWhiteSpace(tour))
        {
            var found = await catalog.TourPricingAsync(null, tour.Trim().ToLowerInvariant(), ct);
            if (found is null) return ApiResults.Ok(new PublicReviewList([], 0, 0));
            q = q.Where(r => r.TourId == found.Id);
        }
        var count = await q.CountAsync(ct);
        var average = count == 0 ? 0 : Math.Round((decimal)await q.AverageAsync(r => (double)r.Rating, ct), 1);
        var rows = await q.OrderByDescending(r => r.PublishedAtUtc).Take(Math.Clamp(limit ?? 12, 1, 50)).ToListAsync(ct);
        var links = await catalog.FindAsync([.. rows.Select(r => r.TourId).OfType<Guid>().Distinct()], ct);
        return ApiResults.Ok(new PublicReviewList([.. rows.Select(r =>
        {
            var link = r.TourId is { } id && links.TryGetValue(id, out var x) && x.Published ? x : null;
            return new PublicReview(r.DisplayName, r.Country, r.Rating, r.Title, r.Text, r.Locale, r.PublishedAtUtc ?? r.CreatedAtUtc,
                link?.Headings.GetValueOrDefault(l) ?? link?.Headings.GetValueOrDefault(Locales.Default) ?? (link is null ? null : r.TourTitle),
                link?.Slugs.GetValueOrDefault(l) ?? link?.Slugs.GetValueOrDefault(Locales.Default));
        })], count, average));
    }

    public async Task<IResult> ListAsync(Caller caller, string? status, string? search, int? page, int? pageSize, CancellationToken ct)
    {
        if (!caller.HasPermission(BookingsPermissionCodes.View)) return ApiResults.Forbidden();
        if (search?.Length > 100) return ApiResults.Validation("Search is limited to 100 characters.");
        var q = store.Db.Reviews.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(status)) q = q.Where(r => r.Status == status);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = $"%{search.Trim().ToLowerInvariant().Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_")}%";
            q = q.Where(r => EF.Functions.Like(r.DisplayName.ToLower(), s, "\\") || EF.Functions.Like(r.Text.ToLower(), s, "\\") || EF.Functions.Like((r.TourTitle ?? "").ToLower(), s, "\\"));
        }
        var total = await q.CountAsync(ct);
        var size = Math.Clamp(pageSize ?? 25, 1, 100);
        var rows = await q.OrderBy(r => r.Status == ReviewStatus.Pending ? 0 : 1).ThenByDescending(r => r.CreatedAtUtc)
            .Skip((Math.Max(1, page ?? 1) - 1) * size).Take(size).ToListAsync(ct);
        var counts = await store.Db.Reviews.AsNoTracking().GroupBy(r => r.Status).Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.Count, ct);
        var bookingIds = rows.Select(r => r.BookingId).OfType<Guid>().ToList();
        var references = await store.Db.Bookings.AsNoTracking().Where(b => bookingIds.Contains(b.Id)).ToDictionaryAsync(b => b.Id, b => b.Reference, ct);
        var people = await names.FindAsync([.. rows.Select(r => r.ModeratedBy).OfType<Guid>().Distinct()], ct);
        return ApiResults.Ok(new ReviewPage([.. rows.Select(r => new ReviewDto(r.Id, r.BookingId, r.BookingId is { } b ? references.GetValueOrDefault(b) : null, r.TourId, r.TourTitle,
            r.DisplayName, r.Country, r.Locale, r.Rating, r.Title, r.Text, r.Status, r.Source, r.SourceNote, r.CreatedAtUtc, r.PublishedAtUtc,
            r.ModeratedBy is { } m ? people.GetValueOrDefault(m)?.Name : null, r.Version.ToString(CultureInfo.InvariantCulture)))], total, counts));
    }
}
