using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using LalibelaWonders.TestSupport;
using Xunit;
using static LalibelaWonders.IntegrationTests.IdentityClient;

namespace LalibelaWonders.IntegrationTests.Content;

/// <summary>docs/modules/content/workflows.md#acceptance-criteria, against the real API and database.</summary>
[Collection(ApiCollection.Name)]
public sealed class ContentTests(ApiFixture api)
{
    private readonly IdentityClient identity = new(api);
    private const string Root = "/api/v1/content";
    private const string Site = "/api/v1/public/content";
    private static int imageCount;

    private static string Unique(string text) => $"{text} {Guid.NewGuid().ToString("N")[..8]}";
    private static string V(JsonElement record) => record.GetProperty("version").GetString()!;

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

    private async Task<(HttpStatusCode Status, JsonElement Body)> Public(string path)
    {
        var response = await identity.Http.GetAsync(path);
        var text = await response.Content.ReadAsStringAsync();
        return (response.StatusCode, text.Length > 0 ? JsonDocument.Parse(text).RootElement.Clone() : default);
    }

    private async Task<Guid> ImageAsync(string token, string scope = "travel", string? alt = "Pilgrims at Bete Giyorgis")
    {
        using var form = new MultipartFormDataContent();
        var file = new ByteArrayContent(TestImages.Jpeg(700 + Interlocked.Increment(ref imageCount), 300, seed: 300));
        file.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");
        form.Add(file, "file", "photo.jpg");
        form.Add(new StringContent(scope), "scope");
        if (alt is not null) form.Add(new StringContent(alt), "alt");
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/media/assets") { Content = form };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var response = await identity.Http.SendAsync(request);
        var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement;
        Assert.True(response.IsSuccessStatusCode, body.ToString());
        return Data(body).GetProperty("id").GetGuid();
    }

    /// <summary>A published destination: the smallest live catalog record a guide can lead to.</summary>
    private async Task<Guid> PublishedDestinationAsync(string token)
    {
        var name = Unique("Lalibela");
        var created = await Ok(HttpMethod.Post, "/api/v1/catalog/destinations", token, new { heading = name }, HttpStatusCode.Created);
        var id = created.GetProperty("id").GetGuid();
        var structured = await Ok(HttpMethod.Put, $"/api/v1/catalog/destinations/{id}", token, new
        {
            version = V(created), region = "Amhara", latitude = 12.0317m, longitude = 39.0476m, bestMonths = new[] { 10, 11 },
            coverImageId = await ImageAsync(token), galleryImageIds = Array.Empty<Guid>(), featured = false, sortOrder = 1, attractions = Array.Empty<object>(),
        });
        await Ok(HttpMethod.Put, $"/api/v1/catalog/destinations/{id}/translations/en", token, new { version = V(structured), status = "reviewed", texts = new { name, summary = "Rock-hewn churches." } });
        await Ok(HttpMethod.Post, $"/api/v1/catalog/destinations/{id}/publish", token);
        return id;
    }

    private async Task<JsonElement> CreateAsync(string token, string site, string kind, string title, string? key = null) =>
        await Ok(HttpMethod.Post, $"{Root}/pages", token, new { site, kind, title, key }, HttpStatusCode.Created);

    private async Task<JsonElement> ReviewEnglishAsync(string token, JsonElement page, object texts, object[]? faqs = null) =>
        await Ok(HttpMethod.Put, $"{Root}/pages/{page.GetProperty("id").GetGuid()}/translations/en", token, new { version = V(page), status = "reviewed", texts, faqs });

    [Fact]
    public async Task Roles_get_only_what_they_may_do()
    {
        var editor = await identity.CreateStaffAsync("Editor");
        var guide = await identity.CreateStaffAsync("Guide");
        Assert.Equal(HttpStatusCode.Forbidden, (await Send(HttpMethod.Post, $"{Root}/pages", guide.AccessToken, new { site = "travel", kind = "standard", title = "Hi" })).Status);
        Assert.Equal(HttpStatusCode.OK, (await Send(HttpMethod.Get, $"{Root}/pages?site=travel", guide.AccessToken)).Status);
        var settings = await Ok(HttpMethod.Get, $"{Root}/settings/shop", editor.AccessToken);
        Assert.Equal(HttpStatusCode.Forbidden, (await Send(HttpMethod.Put, $"{Root}/settings/shop", editor.AccessToken, new { version = V(settings) })).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await Send(HttpMethod.Post, $"{Root}/redirects", editor.AccessToken, new { site = "shop", from = "/x", to = "/y" })).Status);
    }

    [Fact]
    public async Task A_page_shows_only_on_its_own_site_in_reviewed_languages_and_keeps_its_old_address()
    {
        var editor = await identity.CreateStaffAsync("Editor");
        var token = editor.AccessToken;
        var title = Unique("Our story");
        var page = await CreateAsync(token, "news", "standard", title);
        var id = page.GetProperty("id").GetGuid();
        var slug = page.GetProperty("locales").GetProperty("en").GetProperty("slug").GetString()!;

        // A draft isn't public; reviewing needs the summary and body.
        Assert.Equal(HttpStatusCode.NotFound, (await Public($"{Site}/pages/{slug}?site=news&locale=en")).Status);
        var (incomplete, problems) = await Send(HttpMethod.Put, $"{Root}/pages/{id}/translations/en", token, new { version = V(page), status = "reviewed", texts = new { title } });
        Assert.Equal(HttpStatusCode.BadRequest, incomplete);
        Assert.True(problems.GetProperty("errors").TryGetProperty("texts.summary", out _));

        page = await ReviewEnglishAsync(token, page, new { title, summary = "Who we are.", body = "## Lalibela\n\nWe grew up here." });
        page = await Ok(HttpMethod.Put, $"{Root}/pages/{id}/translations/de", token, new { version = V(page), status = "draft", texts = new { title = "Unsere Geschichte" } });
        await Ok(HttpMethod.Post, $"{Root}/pages/{id}/publish", token);

        var (status, shown) = await Public($"{Site}/pages/{slug}?site=news&locale=en");
        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(title, Data(shown).GetProperty("title").GetString());
        Assert.Equal(HttpStatusCode.NotFound, (await Public($"{Site}/pages/{slug}?site=travel&locale=en")).Status);
        var (_, list) = await Public($"{Site}/pages?site=news&locale=de");
        var listed = Data(list).GetProperty("items").EnumerateArray().First(p => p.GetProperty("id").GetGuid() == id);
        Assert.Equal(title, listed.GetProperty("title").GetString()); // German is a draft: English shows
        var (_, other) = await Public($"{Site}/pages?site=shop&locale=en");
        Assert.DoesNotContain(Data(other).GetProperty("items").EnumerateArray(), p => p.GetProperty("id").GetGuid() == id);

        // A new address on a published page: the old one answers with the new one.
        page = await Ok(HttpMethod.Get, $"{Root}/pages/{id}", token);
        await Ok(HttpMethod.Put, $"{Root}/pages/{id}/translations/en", token, new
        {
            version = V(page), status = "reviewed", slug = slug + "-new", texts = new { title, summary = "Who we are.", body = "## Lalibela\n\nWe grew up here." },
        });
        var (_, moved) = await Public($"{Site}/pages/{slug}?site=news&locale=en");
        Assert.Equal(slug + "-new", Data(moved).GetProperty("redirect").GetString());
        var (_, audit) = await identity.SendAsync(HttpMethod.Get, $"/api/v1/audit/entries?entityType=content_page&entityId={id}", (await identity.AdminAsync()).AccessToken);
        Assert.Contains(Data(audit).GetProperty("items").EnumerateArray(), e => e.GetProperty("action").GetString() == "content.page.slug_changed");
    }

    [Fact]
    public async Task Keyed_pages_are_one_per_site_and_stay_on_the_site()
    {
        var editor = await identity.CreateStaffAsync("Editor");
        var admin = await identity.AdminAsync();
        var page = await CreateAsync(editor.AccessToken, "shop", "legal", Unique("Privacy"), key: "privacy");
        Assert.Equal(HttpStatusCode.Conflict, (await Send(HttpMethod.Post, $"{Root}/pages", editor.AccessToken, new { site = "shop", kind = "legal", title = "Again", key = "privacy" })).Status);
        var id = page.GetProperty("id").GetGuid();
        page = await ReviewEnglishAsync(editor.AccessToken, page, new { title = "Privacy", body = "We keep only what we need." });
        Assert.True(page.GetProperty("locales").GetProperty("en").GetProperty("reviewedAtUtc").ValueKind == JsonValueKind.String);
        await Ok(HttpMethod.Post, $"{Root}/pages/{id}/publish", editor.AccessToken);
        Assert.Equal(HttpStatusCode.Conflict, (await Send(HttpMethod.Post, $"{Root}/pages/{id}/archive", editor.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await Send(HttpMethod.Post, $"{Root}/pages/{id}/unpublish", editor.AccessToken)).Status);
        await Ok(HttpMethod.Post, $"{Root}/pages/{id}/unpublish", admin.AccessToken);
    }

    [Fact]
    public async Task A_guide_needs_an_answer_a_cover_of_its_own_site_and_a_live_destination()
    {
        var editor = await identity.CreateStaffAsync("Editor");
        var token = editor.AccessToken;
        Assert.Equal(HttpStatusCode.BadRequest, (await Send(HttpMethod.Post, $"{Root}/pages", token, new { site = "shop", kind = "guide", title = "How?" })).Status);
        var title = Unique("How many days do you need in Lalibela?");
        var page = await CreateAsync(token, "travel", "guide", title);
        var id = page.GetProperty("id").GetGuid();

        var shopPhoto = await ImageAsync(token, scope: "shop");
        var (wrongSite, _) = await Send(HttpMethod.Put, $"{Root}/pages/{id}", token, new { version = V(page), coverImageId = shopPhoto, placement = "none", sortOrder = 0 });
        Assert.Equal(HttpStatusCode.BadRequest, wrongSite);

        page = await Ok(HttpMethod.Put, $"{Root}/pages/{id}", token, new
        {
            version = V(page), coverImageId = await ImageAsync(token), placement = "none", sortOrder = 0,
            faqs = new[] { new { id = (Guid?)null } }, links = new[] { new { entityType = "destination", entityId = await PublishedDestinationAsync(token) } },
        });
        var faq = page.GetProperty("faqs")[0].GetProperty("id").GetGuid();
        var (noAnswer, _) = await Send(HttpMethod.Put, $"{Root}/pages/{id}/translations/en", token, new
        {
            version = V(page), status = "reviewed", texts = new { title, summary = "Plan your days.", body = "Two days see the churches." },
            faqs = new[] { new { id = faq, question = "Is one day enough?", answer = "For the northern group only." } },
        });
        Assert.Equal(HttpStatusCode.BadRequest, noAnswer);
        page = await ReviewEnglishAsync(token, page, new { title, summary = "Plan your days.", answer = "Two full days see all eleven churches.", body = "Two days see the churches." },
            [new { id = faq, question = "Is one day enough?", answer = "For the northern group only." }]);
        Assert.True(page.GetProperty("check").GetProperty("ready").GetBoolean(), page.GetProperty("check").ToString());
        await Ok(HttpMethod.Post, $"{Root}/pages/{id}/publish", token);

        var slug = page.GetProperty("locales").GetProperty("en").GetProperty("slug").GetString();
        var (_, shown) = await Public($"{Site}/pages/{slug}?site=travel&locale=en");
        Assert.Equal("Two full days see all eleven churches.", Data(shown).GetProperty("answer").GetString());
        Assert.Single(Data(shown).GetProperty("links").EnumerateArray());
        Assert.Equal("Is one day enough?", Data(shown).GetProperty("faqs")[0].GetProperty("question").GetString());

        // A new question sends reviewed languages back to draft.
        page = await Ok(HttpMethod.Get, $"{Root}/pages/{id}", token);
        page = await Ok(HttpMethod.Put, $"{Root}/pages/{id}", token, new
        {
            version = V(page), coverImageId = page.GetProperty("coverImageId").GetGuid(), placement = "none", sortOrder = 0,
            faqs = new[] { new { id = (Guid?)faq }, new { id = (Guid?)null } },
            links = page.GetProperty("links").EnumerateArray().Select(l => new { entityType = l.GetProperty("entityType").GetString(), entityId = l.GetProperty("entityId").GetGuid() }).ToArray(),
        });
        Assert.Equal("draft", page.GetProperty("locales").GetProperty("en").GetProperty("status").GetString());
    }

    [Fact]
    public async Task Settings_are_checked_and_shown_only_on_their_site()
    {
        var admin = (await identity.AdminAsync()).AccessToken;
        var settings = await Ok(HttpMethod.Get, $"{Root}/settings/travel", admin);
        var bad = await Send(HttpMethod.Put, $"{Root}/settings/travel", admin, new
        {
            version = V(settings), phone = "0921963678", social = new Dictionary<string, string> { ["instagram"] = "https://evil.example/lalibela" },
            openingHours = new Dictionary<string, object> { ["mon"] = new { opens = "18:00", closes = "08:00" } },
        });
        Assert.Equal(HttpStatusCode.BadRequest, bad.Status);
        var errors = bad.Body.GetProperty("errors");
        Assert.True(errors.TryGetProperty("phone", out _) && errors.TryGetProperty("social.instagram", out _) && errors.TryGetProperty("openingHours.mon", out _), errors.ToString());

        var tagline = Unique("Local guides");
        await Ok(HttpMethod.Put, $"{Root}/settings/travel", admin, new
        {
            version = V(settings), businessName = "Lalibela Wonders Tours", phone = "+251 92 196 3678", whatsApp = "+251921963678", email = "hello@example.com",
            town = "Lalibela", region = "Amhara", country = "et", latitude = 12.0317m, longitude = 39.0476m,
            openingHours = new Dictionary<string, object> { ["mon"] = new { opens = "08:00", closes = "18:00" } },
            social = new Dictionary<string, string> { ["instagram"] = "https://www.instagram.com/lalibelawonders" },
            texts = new Dictionary<string, object> { ["en"] = new { tagline } },
        });
        Assert.Equal(HttpStatusCode.Conflict, (await Send(HttpMethod.Put, $"{Root}/settings/travel", admin, new { version = V(settings) })).Status);
        var (_, travel) = await Public($"{Site}/settings?site=travel&locale=de");
        Assert.Equal("+251921963678", Data(travel).GetProperty("phone").GetString());
        Assert.Equal("ET", Data(travel).GetProperty("country").GetString());
        Assert.Equal(tagline, Data(travel).GetProperty("tagline").GetString()); // English is the fallback
        var (_, shop) = await Public($"{Site}/settings?site=shop&locale=en");
        Assert.NotEqual(tagline, Data(shop).GetProperty("tagline").ValueKind == JsonValueKind.String ? Data(shop).GetProperty("tagline").GetString() : null);
    }

    [Fact]
    public async Task Redirects_stay_on_our_sites_never_chain_and_resolve()
    {
        var admin = (await identity.AdminAsync()).AccessToken;
        var stem = "/" + Guid.NewGuid().ToString("N")[..10];
        Assert.Equal(HttpStatusCode.BadRequest, (await Send(HttpMethod.Post, $"{Root}/redirects", admin, new { site = "travel", from = stem, to = "https://elsewhere.example/" })).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await Send(HttpMethod.Post, $"{Root}/redirects", admin, new { site = "travel", from = "/", to = "/en" })).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await Send(HttpMethod.Post, $"{Root}/redirects", admin, new { site = "travel", from = stem, to = stem + "/" })).Status);

        await Ok(HttpMethod.Post, $"{Root}/redirects", admin, new { site = "travel", from = stem + "-b", to = "/en/about-us" }, HttpStatusCode.Created);
        // Pointing at an address that redirects is a chain.
        Assert.Equal(HttpStatusCode.BadRequest, (await Send(HttpMethod.Post, $"{Root}/redirects", admin, new { site = "travel", from = stem + "-a", to = stem + "-b" })).Status);
        // A redirect from an address others lead to re-points them.
        await Ok(HttpMethod.Post, $"{Root}/redirects", admin, new { site = "travel", from = stem + "-c", to = stem + "-d" }, HttpStatusCode.Created);
        await Ok(HttpMethod.Post, $"{Root}/redirects", admin, new { site = "travel", from = stem + "-d", to = "/en/contact", statusCode = 302 }, HttpStatusCode.Created);
        var (_, c) = await Public($"{Site}/redirects/resolve?site=travel&path={Uri.EscapeDataString(stem.ToUpperInvariant() + "-C/")}");
        Assert.Equal("/en/contact", Data(c).GetProperty("to").GetString());
        Assert.Equal(HttpStatusCode.NotFound, (await Public($"{Site}/redirects/resolve?site=shop&path={stem}-c")).Status);

        var (_, list) = await identity.SendAsync(HttpMethod.Get, $"{Root}/redirects?site=travel&search={stem[1..]}", admin);
        Assert.Equal(3, Data(list).GetProperty("total").GetInt32());
        var d = Data(list).GetProperty("items").EnumerateArray().First(r => r.GetProperty("from").GetString() == stem + "-d");
        await Ok(HttpMethod.Delete, $"{Root}/redirects/{d.GetProperty("id").GetGuid()}", admin);
        Assert.Equal(HttpStatusCode.NotFound, (await Public($"{Site}/redirects/resolve?site=travel&path={stem}-d")).Status);
    }

    [Fact]
    public async Task A_page_written_only_in_English_answers_at_its_English_address_in_every_language()
    {
        var editor = await identity.CreateStaffAsync("Editor");
        var title = Unique("Cookie policy");
        var page = await CreateAsync(editor.AccessToken, "news", "legal", title);
        var id = page.GetProperty("id").GetGuid();
        var slug = page.GetProperty("locales").GetProperty("en").GetProperty("slug").GetString()!;
        await ReviewEnglishAsync(editor.AccessToken, page, new { title, body = "We store your language." });
        await Ok(HttpMethod.Post, $"{Root}/pages/{id}/publish", editor.AccessToken);

        var (status, shown) = await Public($"{Site}/pages/{slug}?site=news&locale=fr");
        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(title, Data(shown).GetProperty("title").GetString());
        Assert.Equal(HttpStatusCode.NotFound, (await Public($"{Site}/pages/{slug}?site=travel&locale=fr")).Status);
    }
}
