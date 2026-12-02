using System.Net;
using System.Text.Json;
using LalibelaWonders.Modules.Bookings.Infrastructure;
using LalibelaWonders.Modules.Bookings.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;
using static LalibelaWonders.IntegrationTests.IdentityClient;

namespace LalibelaWonders.IntegrationTests.Bookings;

/// <summary>docs/modules/bookings/workflows.md#reviews, against the real API and database.</summary>
[Collection(ApiCollection.Name)]
public sealed class ReviewTests(ApiFixture api)
{
    private readonly IdentityClient identity = new(api);

    private async Task<(HttpStatusCode Status, JsonElement Body)> Send(HttpMethod method, string path, string? token = null, object? body = null)
    {
        if (token is null)
        {
            var response = method == HttpMethod.Get ? await identity.Http.GetAsync(path) : (await identity.PostAsync(path, body!)).Response;
            var text = await response.Content.ReadAsStringAsync();
            return (response.StatusCode, text.Length > 0 ? JsonDocument.Parse(text).RootElement.Clone() : default);
        }
        var (r, json) = await identity.SendAsync(method, path, token, body);
        return (r.StatusCode, json);
    }

    /// <summary>A booking whose review link is <paramref name="token"/>, as the reminders job leaves it.</summary>
    private async Task<string> BookingWithReviewLinkAsync()
    {
        var (_, body) = await identity.PostAsync("/api/v1/public/bookings/enquiries", new
        {
            name = "Anna Schmidt", email = $"review-{Guid.NewGuid():N}@example.com", locale = "de", country = "DE", flexibleDates = true, adults = 2, children = 0, consent = true,
        });
        var reference = Data(body).GetProperty("reference").GetString()!;
        var (token, hash) = ReviewTokens.New();
        await using var scope = api.Factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<BookingsDbContext>();
        var booking = await db.Bookings.FirstAsync(b => b.Reference == reference);
        booking.ReviewTokenHash = hash; booking.ReviewTokenExpiresAtUtc = DateTimeOffset.UtcNow.AddDays(90);
        await db.SaveChangesAsync();
        return token;
    }

    [Fact]
    public async Task A_traveller_reviews_once_through_their_link_and_it_shows_only_when_published()
    {
        var token = await BookingWithReviewLinkAsync();
        var (linkStatus, link) = await Send(HttpMethod.Get, $"/api/v1/public/bookings/reviews/link/{token}");
        Assert.Equal(HttpStatusCode.OK, linkStatus);
        Assert.Equal("Anna S.", Data(link).GetProperty("displayName").GetString());
        Assert.Equal(HttpStatusCode.NotFound, (await Send(HttpMethod.Get, "/api/v1/public/bookings/reviews/link/not-a-token")).Status);

        var (bad, problems) = await Send(HttpMethod.Post, "/api/v1/public/bookings/reviews", null, new { token, rating = 6, text = "ok", displayName = "", consent = false });
        Assert.Equal(HttpStatusCode.BadRequest, bad);
        foreach (var f in new[] { "rating", "text", "displayName", "consent" }) Assert.True(problems.GetProperty("errors").TryGetProperty(f, out _), f);

        var text = $"Dave showed us Lalibela like no book could. {Guid.NewGuid():N}";
        var (ok, _) = await Send(HttpMethod.Post, "/api/v1/public/bookings/reviews", null, new { token, rating = 5, title = "Unvergesslich", text, displayName = "Anna S.", consent = true });
        Assert.Equal(HttpStatusCode.Created, ok);
        Assert.Equal((HttpStatusCode)410, (await Send(HttpMethod.Get, $"/api/v1/public/bookings/reviews/link/{token}")).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await Send(HttpMethod.Post, "/api/v1/public/bookings/reviews", null, new { token, rating = 5, text, displayName = "Anna S.", consent = true })).Status);

        var (_, publicBefore) = await Send(HttpMethod.Get, "/api/v1/public/bookings/reviews?limit=50");
        Assert.DoesNotContain(Data(publicBefore).GetProperty("items").EnumerateArray(), r => r.GetProperty("text").GetString() == text);

        var guide = await identity.CreateStaffAsync("Guide");
        var manager = await identity.CreateStaffAsync("BookingsManager");
        var (_, list) = await Send(HttpMethod.Get, "/api/v1/bookings/reviews?status=pending&search=Dave showed", manager.AccessToken);
        var review = Data(list).GetProperty("items").EnumerateArray().First(r => r.GetProperty("text").GetString() == text);
        Assert.Equal("guest", review.GetProperty("source").GetString());
        var id = review.GetProperty("id").GetGuid();
        var publish = new { version = review.GetProperty("version").GetString(), status = "published", displayName = "Anna S.", title = "Unvergesslich", text };
        Assert.Equal(HttpStatusCode.Forbidden, (await Send(HttpMethod.Put, $"/api/v1/bookings/reviews/{id}", guide.AccessToken, publish)).Status);
        Assert.Equal(HttpStatusCode.OK, (await Send(HttpMethod.Put, $"/api/v1/bookings/reviews/{id}", manager.AccessToken, publish)).Status);
        await api.PumpOutboxAsync();
        Assert.Contains(api.Revalidator.Calls, c => c.Contains("reviews"));

        var (_, publicAfter) = await Send(HttpMethod.Get, "/api/v1/public/bookings/reviews?limit=50");
        var shown = Data(publicAfter);
        var item = shown.GetProperty("items").EnumerateArray().First(r => r.GetProperty("text").GetString() == text);
        Assert.Equal("DE", item.GetProperty("country").GetString());
        Assert.True(shown.GetProperty("count").GetInt32() >= 1);
        Assert.InRange(shown.GetProperty("average").GetDecimal(), 1m, 5m);
    }

    [Fact]
    public async Task Reviews_from_elsewhere_need_their_source_and_start_pending()
    {
        var manager = await identity.CreateStaffAsync("BookingsManager");
        var (bad, problems) = await Send(HttpMethod.Post, "/api/v1/bookings/reviews", manager.AccessToken, new { rating = 5, text = "Wonderful trip with Dave.", displayName = "Sylvio M.", locale = "en" });
        Assert.Equal(HttpStatusCode.BadRequest, bad);
        Assert.True(problems.GetProperty("errors").TryGetProperty("sourceNote", out _));
        var (ok, created) = await Send(HttpMethod.Post, "/api/v1/bookings/reviews", manager.AccessToken,
            new { rating = 5, text = "Wonderful trip with Dave.", displayName = "Sylvio M.", locale = "en", sourceNote = "v1 site testimonials" });
        Assert.Equal(HttpStatusCode.Created, ok);
        var (_, list) = await Send(HttpMethod.Get, "/api/v1/bookings/reviews?status=pending&search=Sylvio", manager.AccessToken);
        Assert.Contains(Data(list).GetProperty("items").EnumerateArray(), r => r.GetProperty("id").GetGuid() == Data(created).GetProperty("id").GetGuid()
            && r.GetProperty("source").GetString() == "imported");
    }
}
