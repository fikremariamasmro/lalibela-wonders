using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using LalibelaWonders.TestSupport;
using Microsoft.EntityFrameworkCore;
using Xunit;
using static LalibelaWonders.IntegrationTests.IdentityClient;

namespace LalibelaWonders.IntegrationTests.Catalog;

/// <summary>docs/modules/catalog/workflows.md#acceptance-criteria, against the real API and database.</summary>
[Collection(ApiCollection.Name)]
public sealed class CatalogTests(ApiFixture api)
{
    private readonly IdentityClient identity = new(api);
    private static readonly DateOnly Today = DateOnly.FromDateTime(DateTime.UtcNow);
    private const string Root = "/api/v1/catalog";
    private const string Site = "/api/v1/public/catalog";
    private static int imageCount;

    private static string Unique(string text) => $"{text} {Guid.NewGuid().ToString("N")[..8]}";

    private async Task<(HttpStatusCode Status, JsonElement Body)> Send(HttpMethod method, string path, string token, object? body = null)
    {
        var (response, json) = await identity.SendAsync(method, path, token, body);
        return (response.StatusCode, json);
    }

    private async Task<JsonElement> Ok(HttpMethod method, string path, string token, object? body = null, HttpStatusCode expected = HttpStatusCode.OK)
    {
        var (status, json) = await Send(method, path, token, body);
        Assert.True(status == expected, $"{method} {path}: {(int)status} {json}");
        return Data(json);
    }

    private async Task<(HttpStatusCode Status, JsonElement Body, HttpResponseMessage Response)> Public(string path)
    {
        var response = await identity.Http.GetAsync(path);
        var text = await response.Content.ReadAsStringAsync();
        return (response.StatusCode, text.Length > 0 ? JsonDocument.Parse(text).RootElement.Clone() : default, response);
    }

    private async Task<Guid> ImageAsync(string token, string? alt = "Bete Giyorgis from above")
    {
        using var form = new MultipartFormDataContent();
        // A width no other test uses: the library treats identical files as one image.
        var file = new ByteArrayContent(TestImages.Jpeg(500 + Interlocked.Increment(ref imageCount), 300, seed: 200));
        file.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");
        form.Add(file, "file", "photo.jpg");
        form.Add(new StringContent("travel"), "scope");
        if (alt is not null) form.Add(new StringContent(alt), "alt");
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/media/assets") { Content = form };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var response = await identity.Http.SendAsync(request);
        var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement;
        Assert.True(response.IsSuccessStatusCode, body.ToString());
        return Data(body).GetProperty("id").GetGuid();
    }

    private static string V(JsonElement record) => record.GetProperty("version").GetString()!;

    /// <summary>A published destination with one attraction; returns the destination and attraction ids and its slug.</summary>
    private async Task<(Guid Id, Guid Attraction, string Slug)> PublishedDestinationAsync(string token)
    {
        var name = Unique("Lalibela");
        var created = await Ok(HttpMethod.Post, $"{Root}/destinations", token, new { heading = name }, HttpStatusCode.Created);
        var id = created.GetProperty("id").GetGuid();
        var cover = await ImageAsync(token);
        var structured = await Ok(HttpMethod.Put, $"{Root}/destinations/{id}", token, new
        {
            version = V(created), region = "Amhara", latitude = 12.0317m, longitude = 39.0476m, bestMonths = new[] { 10, 11, 12, 1, 2, 3 },
            coverImageId = cover, galleryImageIds = Array.Empty<Guid>(), featured = true, sortOrder = 1,
            attractions = new[] { new { id = (Guid?)null, kind = "church", latitude = 12.0309m, longitude = 39.0411m, unesco = true, imageId = (Guid?)null } },
        });
        var attraction = structured.GetProperty("structure").GetProperty("attractions")[0].GetProperty("id").GetGuid();
        var translated = await Ok(HttpMethod.Put, $"{Root}/destinations/{id}/translations/en", token, new
        {
            version = V(structured), status = "reviewed", texts = new { name, summary = "Rock-hewn churches." },
            attractions = new[] { new { id = attraction, texts = new { name = "Bete Giyorgis", description = "The cross-shaped church." } } },
        });
        await Ok(HttpMethod.Post, $"{Root}/destinations/{id}/publish", token);
        return (id, attraction, translated.GetProperty("locales").GetProperty("en").GetProperty("slug").GetString()!);
    }

    /// <summary>A ready, published two-day private tour in that destination; returns its id and English slug.</summary>
    private async Task<(Guid Id, string Slug)> PublishedTourAsync(string editor, string bookings, Guid destination, Guid attraction)
    {
        var title = Unique("2-Day Lalibela");
        var tour = await Ok(HttpMethod.Post, $"{Root}/tours", editor, new { heading = title }, HttpStatusCode.Created);
        var id = tour.GetProperty("id").GetGuid();
        tour = await Ok(HttpMethod.Put, $"{Root}/tours/{id}", editor, Structure(V(tour), destination, attraction, await ImageAsync(editor)));
        var days = tour.GetProperty("structure").GetProperty("itinerary").EnumerateArray().Select(d => d.GetProperty("id").GetGuid()).ToList();
        var faq = tour.GetProperty("structure").GetProperty("faqs")[0].GetProperty("id").GetGuid();
        tour = await Ok(HttpMethod.Put, $"{Root}/tours/{id}/translations/en", editor, English(V(tour), title, days, faq));
        await Ok(HttpMethod.Put, $"{Root}/tours/{id}/prices", bookings, new
        {
            version = V(tour), priceOnRequest = false, singleSupplementCents = 25000, depositPercent = 25,
            tiers = new object[] { new { minTravellers = 1, maxTravellers = 1, priceCents = 150000 }, new { minTravellers = 2, maxTravellers = (int?)null, priceCents = 110000 } },
        });
        await Ok(HttpMethod.Post, $"{Root}/tours/{id}/publish", editor);
        return (id, tour.GetProperty("locales").GetProperty("en").GetProperty("slug").GetString()!);
    }

    private static object Structure(string version, Guid destination, Guid attraction, Guid cover, int days = 2, object[]? itinerary = null, object[]? faqs = null, string mode = "private") => new
    {
        version, mode, days, nights = days - 1, themes = new[] { "history", "faith" }, difficulty = "easy", minTravellers = 1, maxTravellers = 8,
        startDestinationId = destination, endDestinationId = destination, destinationIds = new[] { destination }, festivalIds = Array.Empty<Guid>(),
        coverImageId = cover, galleryImageIds = Array.Empty<Guid>(), featured = false, sortOrder = 5,
        itinerary = itinerary ?? Enumerable.Range(1, days).Select(n => (object)new
        {
            id = (Guid?)null, dayNumber = n, overnightDestinationId = (Guid?)destination, meals = new[] { "breakfast" }, attractionIds = new[] { attraction }, imageId = (Guid?)null,
        }).ToArray(),
        faqs = faqs ?? [new { id = (Guid?)null }],
    };

    private static object English(string version, string title, IReadOnlyList<Guid> days, Guid faq, string status = "reviewed", string? slug = null) => new
    {
        version, status, slug, texts = new { title, summary = "Two days among the rock churches.", includes = new[] { "Guide" }, seoTitle = "Lalibela in two days" },
        days = days.Select((d, i) => new { id = d, texts = new { title = $"Day {i + 1}", description = "Churches." } }).ToArray(),
        faqs = new[] { new { id = faq, texts = new { question = "Is it hot?", answer = "Not in January." } } },
    };

    [Fact]
    public async Task Each_role_does_only_its_part()
    {
        var guide = await identity.CreateStaffAsync("Guide");
        var editor = await identity.CreateStaffAsync("Editor");
        var bookings = await identity.CreateStaffAsync("BookingsManager");
        Assert.Equal(HttpStatusCode.OK, (await Send(HttpMethod.Get, $"{Root}/tours", guide.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await Send(HttpMethod.Post, $"{Root}/tours", guide.AccessToken, new { heading = "x" })).Status);

        var tour = await Ok(HttpMethod.Post, $"{Root}/tours", editor.AccessToken, new { heading = Unique("Roles tour") }, HttpStatusCode.Created);
        var id = tour.GetProperty("id").GetGuid();
        Assert.Equal(HttpStatusCode.Forbidden, (await Send(HttpMethod.Put, $"{Root}/tours/{id}/prices", editor.AccessToken, new { version = V(tour), priceOnRequest = true })).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await Send(HttpMethod.Post, $"{Root}/tours/{id}/departures", editor.AccessToken, new { seats = 10, priceCents = 1 })).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await Send(HttpMethod.Put, $"{Root}/tours/{id}/translations/en", bookings.AccessToken, new { version = V(tour) })).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await Send(HttpMethod.Post, $"{Root}/tours/{id}/publish", bookings.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.OK, (await Send(HttpMethod.Put, $"{Root}/tours/{id}/prices", bookings.AccessToken, new { version = V(tour), priceOnRequest = true })).Status);
    }

    [Fact]
    public async Task A_tour_is_published_only_when_complete_and_the_site_shows_only_what_is_published()
    {
        var editor = (await identity.CreateStaffAsync("Editor")).AccessToken;
        var bookings = (await identity.CreateStaffAsync("BookingsManager")).AccessToken;
        var (destination, attraction, destinationSlug) = await PublishedDestinationAsync(editor);

        var title = Unique("2-Day Lalibela");
        var tour = await Ok(HttpMethod.Post, $"{Root}/tours", editor, new { heading = title }, HttpStatusCode.Created);
        var id = tour.GetProperty("id").GetGuid();
        var (status, refused) = await Send(HttpMethod.Post, $"{Root}/tours/{id}/publish", editor);
        Assert.Equal(HttpStatusCode.BadRequest, status);
        var problems = refused.GetProperty("errors").EnumerateObject().Select(p => p.Name).ToList();
        Assert.Equal(["english_not_reviewed", "no_cover", "no_destination", "missing_days", "no_prices"], problems);

        // Reviewing English needs every day and question written.
        tour = await Ok(HttpMethod.Put, $"{Root}/tours/{id}", editor, Structure(V(tour), destination, attraction, await ImageAsync(editor, alt: null)));
        var days = tour.GetProperty("structure").GetProperty("itinerary").EnumerateArray().Select(d => d.GetProperty("id").GetGuid()).ToList();
        var faq = tour.GetProperty("structure").GetProperty("faqs")[0].GetProperty("id").GetGuid();
        (status, var incomplete) = await Send(HttpMethod.Put, $"{Root}/tours/{id}/translations/en", editor, new
        {
            version = V(tour), status = "reviewed", texts = new { title, summary = "Two days." },
            days = new[] { new { id = days[0], texts = new { title = "Day 1", description = "Churches." } } },
        });
        Assert.Equal(HttpStatusCode.BadRequest, status);
        Assert.Contains($"days.{days[1]}", incomplete.GetProperty("errors").EnumerateObject().Select(p => p.Name));
        Assert.Contains($"faqs.{faq}", incomplete.GetProperty("errors").EnumerateObject().Select(p => p.Name));
        tour = await Ok(HttpMethod.Put, $"{Root}/tours/{id}/translations/en", editor, English(V(tour), title, days, faq));
        var slug = tour.GetProperty("locales").GetProperty("en").GetProperty("slug").GetString()!;

        // The cover has no alt text, and there are no prices yet.
        (_, refused) = await Send(HttpMethod.Post, $"{Root}/tours/{id}/publish", editor);
        Assert.Equal(["cover_alt", "no_prices"], refused.GetProperty("errors").EnumerateObject().Select(p => p.Name));
        Assert.Equal(HttpStatusCode.NotFound, (await Public($"{Site}/tours/{slug}")).Status); // a draft isn't on the site

        tour = await Ok(HttpMethod.Put, $"{Root}/tours/{id}", editor, Structure(V(tour), destination, attraction, await ImageAsync(editor),
            itinerary: [.. days.Select((d, i) => (object)new { id = d, dayNumber = i + 1, overnightDestinationId = destination, meals = new[] { "breakfast" }, attractionIds = new[] { attraction }, imageId = (Guid?)null })],
            faqs: [new { id = faq }]));
        Assert.Equal("reviewed", tour.GetProperty("locales").GetProperty("en").GetProperty("status").GetString()); // nothing added: still reviewed
        await Ok(HttpMethod.Put, $"{Root}/tours/{id}/prices", bookings, new
        {
            version = V(tour), priceOnRequest = false, depositPercent = 25,
            tiers = new object[] { new { minTravellers = 1, maxTravellers = 1, priceCents = 150000 }, new { minTravellers = 2, maxTravellers = (int?)null, priceCents = 110000 } },
        });
        var published = await Ok(HttpMethod.Post, $"{Root}/tours/{id}/publish", editor);
        Assert.Equal("published", published.GetProperty("status").GetString());

        var (pageStatus, page, response) = await Public($"{Site}/tours/{slug}?locale=en");
        Assert.Equal(HttpStatusCode.OK, pageStatus);
        Assert.Equal("public, max-age=60", response.Headers.CacheControl?.ToString());
        var data = Data(page);
        Assert.Equal(title, data.GetProperty("title").GetString());
        Assert.Equal("Bete Giyorgis", data.GetProperty("itinerary")[0].GetProperty("attractions")[0].GetProperty("name").GetString());
        Assert.Equal(destinationSlug, data.GetProperty("destinations")[0].GetProperty("slug").GetString());
        Assert.Equal(110000, data.GetProperty("prices").GetProperty("from").GetProperty("priceCents").GetInt32());
        Assert.Equal(["en"], data.GetProperty("alternates").EnumerateObject().Select(p => p.Name));
        var raw = data.ToString(); // the page, not the envelope around it
        Assert.DoesNotContain("deposit", raw, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("\"code\"", raw, StringComparison.Ordinal);
        Assert.DoesNotContain("seatsHeld", raw, StringComparison.Ordinal);

        // German isn't written: the German site shows the English page, and says so.
        Assert.Equal("en", Data((await Public($"{Site}/tours/{slug}?locale=de")).Body).GetProperty("locale").GetString());
        var list = Data((await Public($"{Site}/tours?locale=en&destination={destinationSlug}")).Body);
        Assert.Equal([slug], list.GetProperty("items").EnumerateArray().Select(t => t.GetProperty("slug").GetString()));
        Assert.Empty(Data((await Public($"{Site}/tours?locale=en&destination={destinationSlug}&maxPrice=1000")).Body).GetProperty("items").EnumerateArray());

        await using var db = api.NewDbContext();
        Assert.Contains(await db.OutboxMessages.Where(m => m.Type == "catalog.changed").ToListAsync(), m => m.Payload.Contains($"tour:{id}"));
        Assert.True(await db.AuditLogs.AnyAsync(a => a.Action == "catalog.tour.published" && a.EntityId == id.ToString()));
        Assert.Contains(await db.AuditLogs.Where(a => a.Action == "catalog.tour.prices_changed" && a.EntityId == id.ToString()).ToListAsync(), a => a.Details!.Contains("before"));
    }

    [Fact]
    public async Task Translations_go_live_when_reviewed_and_go_back_to_draft_when_a_day_is_added()
    {
        var editor = (await identity.CreateStaffAsync("Editor")).AccessToken;
        var bookings = (await identity.CreateStaffAsync("BookingsManager")).AccessToken;
        var (destination, attraction, _) = await PublishedDestinationAsync(editor);
        var (id, slug) = await PublishedTourAsync(editor, bookings, destination, attraction);
        var tour = await Ok(HttpMethod.Get, $"{Root}/tours/{id}", editor);
        var days = tour.GetProperty("structure").GetProperty("itinerary").EnumerateArray().Select(d => d.GetProperty("id").GetGuid()).ToList();
        var faq = tour.GetProperty("structure").GetProperty("faqs")[0].GetProperty("id").GetGuid();

        var germanSlug = $"lalibela-zwei-tage-{Guid.NewGuid().ToString("N")[..6]}";
        tour = await Ok(HttpMethod.Put, $"{Root}/tours/{id}/translations/de", editor, English(V(tour), "Zwei Tage Lalibela", days, faq, slug: germanSlug));
        var page = Data((await Public($"{Site}/tours/{germanSlug}?locale=de")).Body);
        Assert.Equal("de", page.GetProperty("locale").GetString());
        Assert.Equal("Zwei Tage Lalibela", page.GetProperty("title").GetString());
        Assert.Equal(germanSlug, page.GetProperty("alternates").GetProperty("de").GetString());
        // The English address on the German site now points to the German one.
        var moved = Data((await Public($"{Site}/tours/{slug}?locale=de")).Body).GetProperty("moved");
        Assert.Equal((germanSlug, "de"), (moved.GetProperty("slug").GetString(), moved.GetProperty("locale").GetString()));

        // A third day has no texts anywhere, so every reviewed language goes back to draft.
        tour = await Ok(HttpMethod.Put, $"{Root}/tours/{id}", editor, Structure(V(tour), destination, attraction, tour.GetProperty("structure").GetProperty("coverImageId").GetGuid(), days: 3,
            itinerary: [.. days.Select((d, i) => (object)new { id = d, dayNumber = i + 1, overnightDestinationId = destination, meals = Array.Empty<string>(), attractionIds = Array.Empty<Guid>(), imageId = (Guid?)null }),
                new { id = (Guid?)null, dayNumber = 3, overnightDestinationId = (Guid?)null, meals = Array.Empty<string>(), attractionIds = Array.Empty<Guid>(), imageId = (Guid?)null }],
            faqs: [new { id = faq }]));
        Assert.Equal("draft", tour.GetProperty("locales").GetProperty("de").GetProperty("status").GetString());
        Assert.Equal("draft", tour.GetProperty("locales").GetProperty("en").GetProperty("status").GetString());
        // The German page falls back to English and redirects to its address.
        moved = Data((await Public($"{Site}/tours/{germanSlug}?locale=de")).Body).GetProperty("moved");
        Assert.Equal(slug, moved.GetProperty("slug").GetString());
    }

    [Fact]
    public async Task A_changed_address_redirects_and_an_archived_tour_points_to_its_destination()
    {
        var editor = (await identity.CreateStaffAsync("Editor")).AccessToken;
        var bookings = (await identity.CreateStaffAsync("BookingsManager")).AccessToken;
        var (destination, attraction, destinationSlug) = await PublishedDestinationAsync(editor);
        var (id, slug) = await PublishedTourAsync(editor, bookings, destination, attraction);
        var tour = await Ok(HttpMethod.Get, $"{Root}/tours/{id}", editor);
        var days = tour.GetProperty("structure").GetProperty("itinerary").EnumerateArray().Select(d => d.GetProperty("id").GetGuid()).ToList();
        var faq = tour.GetProperty("structure").GetProperty("faqs")[0].GetProperty("id").GetGuid();

        var newSlug = slug + "-new";
        tour = await Ok(HttpMethod.Put, $"{Root}/tours/{id}/translations/en", editor, English(V(tour), "Renamed", days, faq, slug: newSlug));
        Assert.Equal([slug], tour.GetProperty("locales").GetProperty("en").GetProperty("formerSlugs").EnumerateArray().Select(s => s.GetString()));
        Assert.Equal(newSlug, Data((await Public($"{Site}/tours/{slug}")).Body).GetProperty("moved").GetProperty("slug").GetString());
        Assert.Equal(newSlug, Data((await Public($"{Site}/tours/{newSlug}")).Body).GetProperty("slug").GetString());

        // The old address stays this tour's: another tour can't take it, but this one can take it back.
        var other = await Ok(HttpMethod.Post, $"{Root}/tours", editor, new { heading = Unique("Other") }, HttpStatusCode.Created);
        var (status, _) = await Send(HttpMethod.Put, $"{Root}/tours/{other.GetProperty("id")}/translations/en", editor, new { version = V(other), status = "draft", slug, texts = new { title = "Other" } });
        Assert.Equal(HttpStatusCode.BadRequest, status);
        tour = await Ok(HttpMethod.Put, $"{Root}/tours/{id}/translations/en", editor, English(V(tour), "Renamed", days, faq, slug: slug));
        Assert.Equal(slug, tour.GetProperty("locales").GetProperty("en").GetProperty("slug").GetString());
        Assert.Equal([newSlug], tour.GetProperty("locales").GetProperty("en").GetProperty("formerSlugs").EnumerateArray().Select(s => s.GetString()));

        // A destination a published tour uses can't be archived; an archived tour points to it.
        Assert.Equal(HttpStatusCode.Conflict, (await Send(HttpMethod.Post, $"{Root}/destinations/{destination}/archive", editor)).Status);
        await Ok(HttpMethod.Post, $"{Root}/tours/{id}/archive", editor);
        moved(Data((await Public($"{Site}/tours/{slug}")).Body).GetProperty("moved"));
        void moved(JsonElement m) => Assert.Equal(("destination", destinationSlug), (m.GetProperty("type").GetString(), m.GetProperty("slug").GetString()));
        Assert.Equal(HttpStatusCode.Conflict, (await Send(HttpMethod.Put, $"{Root}/tours/{id}/translations/en", editor, new { version = "1" })).Status);
        await Ok(HttpMethod.Post, $"{Root}/destinations/{destination}/archive", editor);
        Assert.Equal(HttpStatusCode.OK, (await Public($"{Site}/destinations/{destinationSlug}")).Status); // a moved answer, not 404
    }

    [Fact]
    public async Task Prices_follow_on_without_gaps_and_never_rise_with_the_group()
    {
        var editor = (await identity.CreateStaffAsync("Editor")).AccessToken;
        var bookings = (await identity.CreateStaffAsync("BookingsManager")).AccessToken;
        var tour = await Ok(HttpMethod.Post, $"{Root}/tours", editor, new { heading = Unique("Prices") }, HttpStatusCode.Created);
        var id = tour.GetProperty("id").GetGuid();
        foreach (var tiers in new object[][]
        {
            [new { minTravellers = 1, maxTravellers = 2, priceCents = 2000 }, new { minTravellers = 4, maxTravellers = (int?)null, priceCents = 1000 }],
            [new { minTravellers = 1, maxTravellers = 1, priceCents = 1000 }, new { minTravellers = 2, maxTravellers = (int?)null, priceCents = 2000 }],
            [new { minTravellers = 1, maxTravellers = 3, priceCents = 1000 }],
        })
            Assert.Equal(HttpStatusCode.BadRequest, (await Send(HttpMethod.Put, $"{Root}/tours/{id}/prices", bookings, new { version = V(tour), tiers })).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await Send(HttpMethod.Put, $"{Root}/tours/{id}/prices", bookings, new { version = V(tour), depositPercent = 5 })).Status);
        var saved = await Ok(HttpMethod.Put, $"{Root}/tours/{id}/prices", bookings, new { version = V(tour), tiers = new[] { new { minTravellers = 1, maxTravellers = (int?)null, priceCents = 99000 } } });
        Assert.Equal(HttpStatusCode.Conflict, (await Send(HttpMethod.Put, $"{Root}/tours/{id}/prices", bookings, new { version = V(tour), priceOnRequest = true })).Status); // stale
        Assert.Equal(4, saved.GetProperty("structure").GetProperty("prices").GetProperty("defaultBands").GetArrayLength());
    }

    [Fact]
    public async Task Departures_keep_their_promises()
    {
        var editor = (await identity.CreateStaffAsync("Editor")).AccessToken;
        var bookings = (await identity.CreateStaffAsync("BookingsManager")).AccessToken;
        var tour = await Ok(HttpMethod.Post, $"{Root}/tours", editor, new { heading = Unique("Timket trip") }, HttpStatusCode.Created);
        var id = tour.GetProperty("id").GetGuid();
        var start = Today.AddDays(60);
        Assert.Equal(HttpStatusCode.Conflict, (await Send(HttpMethod.Post, $"{Root}/tours/{id}/departures", bookings, new { startDate = start, seats = 10, priceCents = 200000 })).Status); // private

        var (destination, attraction, _) = await PublishedDestinationAsync(editor);
        await Ok(HttpMethod.Put, $"{Root}/tours/{id}", editor, Structure(V(tour), destination, attraction, await ImageAsync(editor), mode: "scheduled"));
        Assert.Equal(HttpStatusCode.BadRequest, (await Send(HttpMethod.Post, $"{Root}/tours/{id}/departures", bookings, new { startDate = Today, seats = 10, priceCents = 200000 })).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await Send(HttpMethod.Post, $"{Root}/tours/{id}/departures", bookings, new { startDate = start, seats = 61, priceCents = 200000 })).Status);
        var departure = await Ok(HttpMethod.Post, $"{Root}/tours/{id}/departures", bookings, new { startDate = start, seats = 10, priceCents = 200000, notes = new { en = "Small group" } }, HttpStatusCode.Created);
        var departureId = departure.GetProperty("id").GetGuid();
        Assert.Equal(start.AddDays(1).ToString("yyyy-MM-dd"), departure.GetProperty("endDate").GetString());

        // Bookings (Phase 1.4) hold seats; until then the database stands in.
        await using (var db = api.NewDbContext())
        {
            await db.Database.ExecuteSqlRawAsync("UPDATE catalog.departures SET seats_held = 4 WHERE id = {0}", departureId);
            await Assert.ThrowsAnyAsync<Exception>(() => db.Database.ExecuteSqlRawAsync("UPDATE catalog.departures SET seats_held = 11 WHERE id = {0}", departureId));
        }
        departure = await Ok(HttpMethod.Get, $"{Root}/departures?tourId={id}", bookings);
        var version = departure[0].GetProperty("version").GetString();
        Assert.Equal(6, departure[0].GetProperty("freeSeats").GetInt32());
        Assert.Equal(HttpStatusCode.Conflict, (await Send(HttpMethod.Put, $"{Root}/departures/{departureId}", bookings, new { version, seats = 3, priceCents = 200000 })).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await Send(HttpMethod.Put, $"{Root}/departures/{departureId}", bookings, new { version, seats = 10, priceCents = 200000, status = "cancelled" })).Status);
        Assert.Equal(HttpStatusCode.Conflict, (await Send(HttpMethod.Put, $"{Root}/departures/{departureId}", bookings, new { version, seats = 10, priceCents = 200000, status = "cancelled", cancelReason = "Weather" })).Status);
        var guaranteed = await Ok(HttpMethod.Put, $"{Root}/departures/{departureId}", bookings, new { version, seats = 12, priceCents = 190000, status = "guaranteed" });
        Assert.Equal(("guaranteed", 8), (guaranteed.GetProperty("status").GetString(), guaranteed.GetProperty("freeSeats").GetInt32()));

        await using var check = api.NewDbContext();
        var changes = await check.AuditLogs.Where(a => a.Action == "catalog.departure.changed" && a.EntityId == departureId.ToString()).ToListAsync();
        Assert.Contains(changes, a => a.Details!.Contains("190000")); // details are jsonb: compared here, not in SQL
    }

    [Fact]
    public async Task Festival_dates_come_from_the_ethiopian_calendar_and_can_be_corrected()
    {
        var editor = (await identity.CreateStaffAsync("Editor")).AccessToken;
        var bookings = (await identity.CreateStaffAsync("BookingsManager")).AccessToken;
        var festival = await Ok(HttpMethod.Post, $"{Root}/festivals", editor, new { heading = "Timket", code = $"timket-{Guid.NewGuid().ToString("N")[..6]}" }, HttpStatusCode.Created);
        var id = festival.GetProperty("id").GetGuid();
        Assert.Equal(HttpStatusCode.BadRequest, (await Send(HttpMethod.Put, $"{Root}/festivals/{id}", editor, new
        {
            version = V(festival), rule = "ethiopian", ethiopianMonth = 13, ethiopianDay = 7, startOffsetDays = 0, lengthDays = 1,
        })).Status);
        festival = await Ok(HttpMethod.Put, $"{Root}/festivals/{id}", editor, new
        {
            version = V(festival), rule = "ethiopian", ethiopianMonth = 5, ethiopianDay = 11, startOffsetDays = -1, lengthDays = 3,
        });
        var nextYear = Today.Year + 1;
        var dates = await Ok(HttpMethod.Get, $"{Root}/festivals/{id}/dates", editor);
        var year = dates.EnumerateArray().Single(y => y.GetProperty("year").GetInt32() == nextYear);
        var computed = DateOnly.Parse(year.GetProperty("computed").GetProperty("start").GetString()!, System.Globalization.CultureInfo.InvariantCulture);
        Assert.Equal(LalibelaWonders.Shared.Calendar.EthiopianCalendar.InGregorianYear(nextYear, 5, 11)!.Value.AddDays(-1), computed);

        var corrected = computed.AddDays(1);
        await Ok(HttpMethod.Put, $"{Root}/festivals/{id}/dates/{nextYear}", editor, new { startDate = corrected, endDate = corrected.AddDays(2), note = "As announced" });
        dates = await Ok(HttpMethod.Get, $"{Root}/festivals/{id}/dates", editor);
        year = dates.EnumerateArray().Single(y => y.GetProperty("year").GetInt32() == nextYear);
        Assert.Equal(corrected.ToString("yyyy-MM-dd"), year.GetProperty("effective").GetProperty("start").GetString());

        // A departure tied to the festival must overlap it.
        var tour = await Ok(HttpMethod.Post, $"{Root}/tours", editor, new { heading = Unique("Timket") }, HttpStatusCode.Created);
        var (destination, attraction, _) = await PublishedDestinationAsync(editor);
        await Ok(HttpMethod.Put, $"{Root}/tours/{tour.GetProperty("id")}", editor, Structure(V(tour), destination, attraction, await ImageAsync(editor), mode: "both"));
        Assert.Equal(HttpStatusCode.BadRequest, (await Send(HttpMethod.Post, $"{Root}/tours/{tour.GetProperty("id")}/departures", bookings,
            new { startDate = corrected.AddDays(30), seats = 10, priceCents = 200000, festivalId = id })).Status);
        await Ok(HttpMethod.Post, $"{Root}/tours/{tour.GetProperty("id")}/departures", bookings,
            new { startDate = corrected.AddDays(-1), seats = 10, priceCents = 200000, festivalId = id }, HttpStatusCode.Created);

        await Ok(HttpMethod.Delete, $"{Root}/festivals/{id}/dates/{nextYear}", editor);
        dates = await Ok(HttpMethod.Get, $"{Root}/festivals/{id}/dates", editor);
        Assert.Equal(JsonValueKind.Null, dates.EnumerateArray().Single(y => y.GetProperty("year").GetInt32() == nextYear).GetProperty("override").ValueKind);
    }
}

[Collection(ApiCollection.Name)]
public sealed class RevalidationTests(ApiFixture api)
{
    private readonly IdentityClient identity = new(api);

    [Fact]
    public async Task Publishing_and_image_texts_tell_the_public_apps()
    {
        var editor = (await identity.CreateStaffAsync("Editor")).AccessToken;
        var (_, created) = await identity.SendAsync(HttpMethod.Post, "/api/v1/catalog/festivals", editor, new { heading = "Meskel", code = $"meskel-{Guid.NewGuid().ToString("N")[..6]}" });
        var id = Data(created).GetProperty("id").GetGuid();
        await identity.SendAsync(HttpMethod.Post, $"/api/v1/catalog/festivals/{id}/archive", editor);
        await api.PumpOutboxAsync();
        Assert.DoesNotContain(api.Revalidator.Calls, tags => tags.Contains($"festival:{id}")); // a draft was never on the site
        await identity.SendAsync(HttpMethod.Post, $"/api/v1/catalog/festivals/{id}/restore", editor);
        await api.PumpOutboxAsync();
        Assert.Contains(api.Revalidator.Calls, tags => tags.Contains($"festival:{id}") && tags.Contains("festivals") && tags.Contains("sitemap"));

        // An image's alt text is on every page that shows it.
        using var form = new MultipartFormDataContent();
        var file = new ByteArrayContent(LalibelaWonders.TestSupport.TestImages.Jpeg(777, 333, seed: 201));
        file.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("image/jpeg");
        form.Add(file, "file", "x.jpg");
        form.Add(new StringContent("travel"), "scope");
        using var upload = new HttpRequestMessage(HttpMethod.Post, "/api/v1/media/assets") { Content = form };
        upload.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", editor);
        var asset = Data(JsonDocument.Parse(await (await identity.Http.SendAsync(upload)).Content.ReadAsStringAsync()).RootElement);
        await api.PumpOutboxAsync();
        var before = api.Revalidator.Calls.Count(t => t.SequenceEqual(["images"]));
        await identity.SendAsync(HttpMethod.Put, $"/api/v1/media/assets/{asset.GetProperty("id")}", editor, new
        {
            version = (await identity.SendAsync(HttpMethod.Get, $"/api/v1/media/assets/{asset.GetProperty("id")}", editor)).Body.GetProperty("data").GetProperty("version").GetString(),
            texts = new[] { new { locale = "en", alt = "Meskel bonfire" } },
        });
        await api.PumpOutboxAsync();
        Assert.Equal(before + 1, api.Revalidator.Calls.Count(t => t.SequenceEqual(["images"])));
    }
}
