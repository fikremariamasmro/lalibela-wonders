using System.Globalization;
using LalibelaWonders.Modules.Bookings.Contracts;
using LalibelaWonders.Modules.Bookings.Infrastructure;
using LalibelaWonders.Modules.Bookings.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Catalog;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Localization;
using LalibelaWonders.Shared.Outbox;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Bookings.Commands;

/// <summary>Reviews: written by travellers through their link, added by staff from elsewhere, published or hidden by staff
/// (docs/modules/bookings/workflows.md#reviews).</summary>
internal sealed class ReviewCommandHandlers(BookingStore store, BookingNotifier notify, ICatalogLookup catalog)
{
    private const string Entity = "review";
    private const string Gone = "This review link has been used or has expired. Thank you! For anything else, write to us on WhatsApp.";

    /// <summary>"Anna Schmidt" → "Anna S.": the name a review shows unless the traveller writes another.</summary>
    public static string ShortName(string name)
    {
        var parts = name.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        return parts.Length < 2 ? name.Trim() : $"{parts[0]} {char.ToUpper(parts[^1][0], CultureInfo.InvariantCulture)}.";
    }

    private static Dictionary<string, string[]> Check(int rating, string? title, string? text, string? displayName, string? country)
    {
        var e = new Dictionary<string, string[]>();
        if (rating is < 1 or > 5) e["rating"] = ["Choose 1 to 5 stars."];
        if (EnquiryRules.Blank(title)?.Length > 120) e["title"] = ["At most 120 characters."];
        var t = EnquiryRules.Blank(text);
        if (t is null || t.Length < 10) e["text"] = ["A few words about your trip, please."]; else if (t.Length > 2000) e["text"] = ["At most 2,000 characters."];
        var n = EnquiryRules.Blank(displayName);
        if (n is null) e["displayName"] = ["The name to show, please."]; else if (n.Length > 80) e["displayName"] = ["At most 80 characters."];
        var c = EnquiryRules.Blank(country)?.ToUpperInvariant();
        if (c is not null && (c.Length != 2 || !c.All(char.IsAsciiLetterUpper))) e["country"] = ["Choose a country."];
        return e;
    }

    private void Changed() => store.Db.Stage(BookingsMessages.ReviewsChanged, "{}");

    /// <summary>A traveller's review, through the link in their review email. One per booking; pending until staff publish it.</summary>
    public async Task<IResult> SubmitAsync(SubmitReviewRequest r, CancellationToken ct)
    {
        if (!string.IsNullOrEmpty(r.Website)) return ApiResults.Created(new { }, "Thank you.");
        if (!ReviewTokens.LooksValid(r.Token)) return ApiResults.NotFound(Gone);
        var hash = ReviewTokens.Hash(r.Token!);
        var b = await store.Db.Bookings.FirstOrDefaultAsync(x => x.ReviewTokenHash == hash, ct);
        if (b is null || b.ReviewTokenExpiresAtUtc < store.Now || await store.Db.Reviews.AnyAsync(x => x.BookingId == b.Id, ct)) return ApiResults.NotFound(Gone);
        var errors = Check(r.Rating, r.Title, r.Text, r.DisplayName, r.Country);
        if (!r.Consent) errors["consent"] = ["Please agree that we may show your review."];
        if (errors.Count > 0) return ApiResults.Validation("Please check the highlighted fields.", errors);

        var review = new Review
        {
            Id = Guid.CreateVersion7(), BookingId = b.Id, TourId = b.TourId, TourTitle = b.TourTitle, DisplayName = EnquiryRules.Blank(r.DisplayName)!,
            Country = EnquiryRules.Blank(r.Country)?.ToUpperInvariant() ?? b.Country, Locale = b.Locale, Rating = r.Rating, Title = EnquiryRules.Blank(r.Title),
            Text = EnquiryRules.Blank(r.Text)!, Status = ReviewStatus.Pending, Source = ReviewSources.Guest, CreatedAtUtc = store.Now, UpdatedAtUtc = store.Now,
        };
        store.Db.Reviews.Add(review);
        b.ReviewTokenHash = null; b.ReviewTokenExpiresAtUtc = null;
        store.Db.Audit(null, BookingsAuditActions.ReviewReceived, Entity, review.Id.ToString(), AuditEntries.Details(new { b.Reference, review.Rating }));
        await notify.StaffAsync(BookingsPermissionCodes.Manage, BookingsNotifications.ReviewReceived, new()
            { ["name"] = review.DisplayName, ["rating"] = review.Rating.ToString(CultureInfo.InvariantCulture), ["tour"] = BookingNotifier.TourText(b, "en"), ["link"] = notify.AdminReviews }, ct);
        await store.Db.SaveChangesAsync(ct);
        return ApiResults.Created(new { }, "Thank you for your review!");
    }

    /// <summary>A review from elsewhere (Tripadvisor, Google, an email, v1), with where it came from. Pending like the rest.</summary>
    public async Task<IResult> AddAsync(Caller caller, AddReviewRequest r, CancellationToken ct)
    {
        if (!caller.HasPermission(BookingsPermissionCodes.Manage)) return ApiResults.Forbidden();
        var errors = Check(r.Rating, r.Title, r.Text, r.DisplayName, r.Country);
        if (!Locales.IsLaunch(r.Locale)) errors["locale"] = ["English, German or French."];
        var note = EnquiryRules.Blank(r.SourceNote);
        if (note is null) errors["sourceNote"] = ["Where it comes from (Tripadvisor, Google, an email…), so it can be checked."]; else if (note.Length > 200) errors["sourceNote"] = ["At most 200 characters."];
        var tour = r.TourId is { } id ? await catalog.TourPricingAsync(id, null, ct) : null;
        if (r.TourId is not null && tour is null) errors["tourId"] = ["That tour doesn't exist."];
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);
        var review = new Review
        {
            Id = Guid.CreateVersion7(), TourId = tour?.Id, TourTitle = tour is null ? null : tour.Titles.GetValueOrDefault(Locales.Default) ?? tour.Code,
            DisplayName = EnquiryRules.Blank(r.DisplayName)!, Country = EnquiryRules.Blank(r.Country)?.ToUpperInvariant(), Locale = r.Locale!, Rating = r.Rating,
            Title = EnquiryRules.Blank(r.Title), Text = EnquiryRules.Blank(r.Text)!, Status = ReviewStatus.Pending, Source = ReviewSources.Imported, SourceNote = note,
            CreatedAtUtc = store.Now, UpdatedAtUtc = store.Now,
        };
        store.Db.Reviews.Add(review);
        store.Db.Audit(caller.UserId, BookingsAuditActions.ReviewAdded, Entity, review.Id.ToString(), AuditEntries.Details(new { review.Rating, note }));
        await store.Db.SaveChangesAsync(ct);
        return ApiResults.Created(new { id = review.Id }, "Added as pending: publish it once you've checked it.");
    }

    /// <summary>Publish, hide, or correct a typo in the name, title or text.</summary>
    public async Task<IResult> ModerateAsync(Caller caller, Guid id, ModerateReviewRequest r, CancellationToken ct)
    {
        if (!caller.HasPermission(BookingsPermissionCodes.Manage)) return ApiResults.Forbidden();
        var review = await store.Db.Reviews.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (review is null) return ApiResults.NotFound("No such review.");
        if (!uint.TryParse(r.Version, NumberStyles.None, CultureInfo.InvariantCulture, out var v)) return ApiResults.Validation("The version is missing.");
        if (v != review.Version) return ApiResults.Conflict(BookingStore.Stale);
        var errors = Check(review.Rating, r.Title, r.Text, r.DisplayName, review.Country);
        if (r.Status is null || !ReviewStatus.All.Contains(r.Status)) errors["status"] = ["Pending, published or hidden."];
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);
        var wasLive = review.Status == ReviewStatus.Published;
        review.DisplayName = EnquiryRules.Blank(r.DisplayName)!; review.Title = EnquiryRules.Blank(r.Title); review.Text = EnquiryRules.Blank(r.Text)!;
        if (review.Status != r.Status)
        {
            review.Status = r.Status!;
            if (r.Status == ReviewStatus.Published) review.PublishedAtUtc ??= store.Now;
        }
        review.ModeratedBy = caller.UserId; review.UpdatedAtUtc = store.Now;
        if (wasLive || review.Status == ReviewStatus.Published) Changed();
        store.Db.Audit(caller.UserId, BookingsAuditActions.ReviewModerated, Entity, id.ToString(), AuditEntries.Details(new { review.Status }));
        await store.Db.SaveChangesAsync(ct);
        return ApiResults.Ok(new { review.Status, Version = review.Version.ToString(CultureInfo.InvariantCulture) },
            review.Status == ReviewStatus.Published ? "Published: it shows on the site within a minute." : review.Status == ReviewStatus.Hidden ? "Hidden from the site." : "Saved.");
    }
}
