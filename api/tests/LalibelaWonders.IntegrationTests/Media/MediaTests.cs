using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using LalibelaWonders.Shared.Media;
using LalibelaWonders.Shared.Storage;
using LalibelaWonders.TestSupport;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NetVips;
using Xunit;
using static LalibelaWonders.IntegrationTests.IdentityClient;

namespace LalibelaWonders.IntegrationTests.Media;

[Collection(ApiCollection.Name)]
public sealed class MediaTests(ApiFixture api)
{
    private readonly IdentityClient identity = new(api);

    private async Task<(HttpResponseMessage Response, JsonElement Body)> UploadAsync(string token, byte[] bytes, string name = "photo.jpg",
        string contentType = "image/jpeg", string? alt = null, string? tags = null, string? scope = "travel")
    {
        using var form = new MultipartFormDataContent();
        var file = new ByteArrayContent(bytes);
        file.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        form.Add(file, "file", name);
        if (alt is not null) form.Add(new StringContent(alt), "alt");
        if (tags is not null) form.Add(new StringContent(tags), "tags");
        if (scope is not null) form.Add(new StringContent(scope), "scope");
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/media/assets") { Content = form };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var response = await identity.Http.SendAsync(request);
        var text = await response.Content.ReadAsStringAsync();
        return (response, text.Length > 0 ? JsonDocument.Parse(text).RootElement.Clone() : default);
    }

    private async Task<JsonElement> GetAsync(string token, Guid id)
    {
        var (response, body) = await identity.SendAsync(HttpMethod.Get, $"/api/v1/media/assets/{id}", token);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return Data(body);
    }

    private T Service<T>() where T : notnull => api.Factory.Services.CreateScope().ServiceProvider.GetRequiredService<T>();

    [Fact]
    public async Task Each_role_gets_only_what_it_may_do()
    {
        var guide = await identity.CreateStaffAsync("Guide");
        var bookings = await identity.CreateStaffAsync("BookingsManager");
        Assert.Equal(HttpStatusCode.Forbidden, (await identity.SendAsync(HttpMethod.Get, "/api/v1/media/assets", guide.AccessToken)).Response.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await identity.SendAsync(HttpMethod.Get, "/api/v1/media/assets", bookings.AccessToken)).Response.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await UploadAsync(bookings.AccessToken, TestImages.Jpeg(400, 300, seed: 1))).Response.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await identity.SendAsync(HttpMethod.Put, $"/api/v1/media/assets/{Guid.NewGuid()}", bookings.AccessToken, new { version = "1" })).Response.StatusCode);
    }

    [Fact]
    public async Task An_upload_is_stripped_stored_upright_and_gets_public_immutable_variants()
    {
        var editor = await identity.CreateStaffAsync("Editor");
        var (response, body) = await UploadAsync(editor.AccessToken, TestImages.Jpeg(1400, 1000, orientation: 6, seed: 2), "IMG_0001.jpg",
            alt: "Pilgrims in white at Bete Giyorgis", tags: "Lalibela, timket");
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var asset = Data(body);
        var id = asset.GetProperty("id").GetGuid();
        Assert.Equal("processing", asset.GetProperty("status").GetString());
        Assert.Equal((1000, 1400), (asset.GetProperty("width").GetInt32(), asset.GetProperty("height").GetInt32()));
        Assert.Equal(["lalibela", "timket"], asset.GetProperty("tags").EnumerateArray().Select(t => t.GetString()));
        Assert.False(asset.GetProperty("needsAlt").GetBoolean());

        // The stored original carries no location or other metadata.
        var original = await Service<IObjectStorage>().GetAsync($"originals/{id}.jpg", CancellationToken.None);
        Assert.NotNull(original);
        using (var stored = Image.NewFromBuffer(original))
        {
            Assert.False(stored.Contains("exif-data"));
            Assert.Equal((1000, 1400), (stored.Width, stored.Height));
        }
        // ...and isn't public.
        Assert.Equal(HttpStatusCode.NotFound, (await api.BrowseAsync($"{ApiFixture.FilesUrl}/originals/{id}.jpg")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await api.BrowseAsync($"{ApiFixture.FilesUrl}/v/../originals/{id}.jpg")).StatusCode);

        await api.PumpOutboxAsync();
        var ready = await GetAsync(editor.AccessToken, id);
        Assert.Equal("ready", ready.GetProperty("status").GetString());
        var variants = ready.GetProperty("variants").EnumerateArray().ToList();
        Assert.Equal(9, variants.Count); // 320, 640, 960 × avif, webp, jpeg
        Assert.Matches("^#[0-9a-f]{6}$", ready.GetProperty("color").GetString());

        var avif = variants.First(v => v.GetProperty("format").GetString() == "avif" && v.GetProperty("width").GetInt32() == 640);
        var served = await api.BrowseAsync(avif.GetProperty("url").GetString()!);
        Assert.Equal(HttpStatusCode.OK, served.StatusCode);
        Assert.Equal("image/avif", served.Content.Headers.ContentType?.MediaType);
        Assert.Equal("cross-origin", served.Headers.GetValues("Cross-Origin-Resource-Policy").Single());
        // The two origins stay apart: no API on the files host, no pictures on the API's.
        Assert.Equal(HttpStatusCode.NotFound, (await api.BrowseAsync($"{ApiFixture.FilesUrl}/api/v1/meta")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await api.Factory.CreateClient().GetAsync(new Uri(avif.GetProperty("url").GetString()!).PathAndQuery)).StatusCode);
        Assert.Contains("immutable", served.Headers.CacheControl?.ToString() ?? served.Content.Headers.GetValues("Cache-Control").FirstOrDefault() ?? "");
        Assert.Contains($"/v/{id}/1/640.avif", avif.GetProperty("url").GetString());

        // Other modules see it through the Shared lookup.
        var image = (await Service<IMediaLookup>().FindAsync([id], CancellationToken.None))[id];
        Assert.True(image.HasAlt);
        Assert.Equal("Pilgrims in white at Bete Giyorgis", image.Alt["en"]);
        Assert.Equal(9, image.Sources.Count);

        await using var db = api.NewDbContext();
        var actions = await db.AuditLogs.Where(a => a.EntityId == id.ToString()).Select(a => a.Action).ToListAsync();
        Assert.Equal(["media.asset.processed", "media.asset.uploaded"], actions.Order());
    }

    [Fact]
    public async Task The_same_file_twice_is_one_asset()
    {
        var editor = await identity.CreateStaffAsync("Editor");
        var bytes = TestImages.Jpeg(500, 400, seed: 3);
        var (_, first) = await UploadAsync(editor.AccessToken, bytes);
        var (again, second) = await UploadAsync(editor.AccessToken, bytes, "copy.jpg");
        Assert.Equal(HttpStatusCode.OK, again.StatusCode);
        Assert.True(Data(second).GetProperty("duplicate").GetBoolean());
        Assert.Equal(Data(first).GetProperty("id").GetGuid(), Data(second).GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task Each_business_keeps_its_own_images()
    {
        var editor = await identity.CreateStaffAsync("Editor");
        var tag = $"s{Guid.NewGuid():N}"[..20];
        var bytes = TestImages.Jpeg(420, 300, seed: 11);
        var (_, travel) = await UploadAsync(editor.AccessToken, bytes, "cross.jpg", tags: tag);
        var (shopResponse, shop) = await UploadAsync(editor.AccessToken, bytes, "cross.jpg", tags: tag, scope: "shop");
        Assert.Equal(HttpStatusCode.Created, shopResponse.StatusCode);
        Assert.NotEqual(Data(travel).GetProperty("id").GetGuid(), Data(shop).GetProperty("id").GetGuid());
        Assert.Equal("shop", Data(shop).GetProperty("scope").GetString());

        async Task<List<Guid>> ListAsync(string scope) =>
            [.. Data((await identity.SendAsync(HttpMethod.Get, $"/api/v1/media/assets?tag={tag}&scope={scope}&page=1", editor.AccessToken)).Body)
                .GetProperty("items").EnumerateArray().Select(i => i.GetProperty("id").GetGuid())];
        Assert.Equal([Data(travel).GetProperty("id").GetGuid()], await ListAsync("travel"));
        Assert.Equal([Data(shop).GetProperty("id").GetGuid()], await ListAsync("shop"));
        Assert.Empty(await ListAsync("news"));

        Assert.Equal(HttpStatusCode.BadRequest, (await UploadAsync(editor.AccessToken, TestImages.Jpeg(420, 300, seed: 12), scope: null)).Response.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await UploadAsync(editor.AccessToken, TestImages.Jpeg(420, 300, seed: 13), scope: "blog")).Response.StatusCode);
    }

    [Fact]
    public async Task Files_that_are_not_usable_photos_are_refused_with_the_right_status()
    {
        var editor = await identity.CreateStaffAsync("Editor");
        var cases = new (byte[] Bytes, string Name, HttpStatusCode Status, string? Says)[]
        {
            (TestImages.HeicHeader(), "IMG_8733.HEIC", HttpStatusCode.UnsupportedMediaType, "HEIC"),
            (TestImages.Gif(), "loop.gif", HttpStatusCode.UnsupportedMediaType, "Animated"),
            (TestImages.Svg(), "logo.svg", HttpStatusCode.UnsupportedMediaType, "SVG"),
            ("not a photo at all"u8.ToArray(), "photo.jpg", HttpStatusCode.UnsupportedMediaType, "JPEG, PNG, WebP or AVIF"),
            (TestImages.Jpeg(120, 900, seed: 4), "thin.jpg", HttpStatusCode.BadRequest, "too small"),
            ([0xFF, 0xD8, 0xFF, 0xE0, 9, 9, 9, 9, 9, 9], "broken.jpg", HttpStatusCode.BadRequest, null),
        };
        foreach (var (bytes, name, status, says) in cases)
        {
            var (response, body) = await UploadAsync(editor.AccessToken, bytes, name);
            Assert.True(response.StatusCode == status, $"{name}: {response.StatusCode} {body}");
            if (says is not null) Assert.Contains(says, body.GetProperty("message").GetString());
        }

        var huge = new byte[21 * 1024 * 1024];
        TestImages.Jpeg(300, 300, seed: 5).CopyTo(huge, 0);
        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, (await UploadAsync(editor.AccessToken, huge, "huge.jpg")).Response.StatusCode);
    }

    [Fact]
    public async Task Texts_are_saved_per_language_and_a_stale_edit_is_refused()
    {
        var editor = await identity.CreateStaffAsync("Editor");
        var (_, body) = await UploadAsync(editor.AccessToken, TestImages.Jpeg(600, 400, seed: 6), tags: "axum");
        var asset = Data(body);
        var id = asset.GetProperty("id").GetGuid();
        var version = asset.GetProperty("version").GetString();
        Assert.True(asset.GetProperty("needsAlt").GetBoolean());

        var (saved, savedBody) = await identity.SendAsync(HttpMethod.Put, $"/api/v1/media/assets/{id}", editor.AccessToken, new
        {
            version,
            credit = "Dave",
            tags = new[] { "Axum", "obelisk" },
            texts = new[] { new { locale = "en", alt = "The great stele of Axum", caption = (string?)null }, new { locale = "de", alt = "Die große Stele von Aksum", caption = (string?)"Aksum" } },
        });
        Assert.True(saved.IsSuccessStatusCode, savedBody.ToString());
        var updated = Data(savedBody);
        Assert.False(updated.GetProperty("needsAlt").GetBoolean());
        Assert.Equal(["axum", "obelisk"], updated.GetProperty("tags").EnumerateArray().Select(t => t.GetString()));
        Assert.Equal(["en", "de"], updated.GetProperty("texts").EnumerateArray().Select(t => t.GetProperty("locale").GetString()));

        var (stale, _) = await identity.SendAsync(HttpMethod.Put, $"/api/v1/media/assets/{id}", editor.AccessToken, new { version, credit = "Someone else" });
        Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
        var (badLocale, _) = await identity.SendAsync(HttpMethod.Put, $"/api/v1/media/assets/{id}", editor.AccessToken,
            new { version = updated.GetProperty("version").GetString(), texts = new[] { new { locale = "xx", alt = "?" } } });
        Assert.Equal(HttpStatusCode.BadRequest, badLocale.StatusCode);
    }

    [Fact]
    public async Task The_library_filters_and_archive_hides_without_breaking_pages()
    {
        var editor = await identity.CreateStaffAsync("Editor");
        var tag = $"t{Guid.NewGuid():N}"[..20];
        var (_, a) = await UploadAsync(editor.AccessToken, TestImages.Jpeg(400, 300, seed: 7), "simien-gelada.jpg", alt: "Gelada monkeys on a ridge", tags: tag);
        var (_, b) = await UploadAsync(editor.AccessToken, TestImages.Jpeg(400, 300, seed: 8), "simien-view.jpg", tags: tag);
        var withAlt = Data(a).GetProperty("id").GetGuid();
        var without = Data(b).GetProperty("id").GetGuid();

        async Task<List<Guid>> ListAsync(string query) =>
            [.. Data((await identity.SendAsync(HttpMethod.Get, $"/api/v1/media/assets?tag={tag}&{query}", editor.AccessToken)).Body)
                .GetProperty("items").EnumerateArray().Select(i => i.GetProperty("id").GetGuid())];

        Assert.Equal([without, withAlt], await ListAsync(""));
        Assert.Equal([without], await ListAsync("needsAlt=true"));
        Assert.Equal([withAlt], await ListAsync("search=GELADA"));
        Assert.Equal([withAlt], await ListAsync("search=gelada%20monkeys"));

        // Numbered pages with the total, in the order asked for.
        var (_, firstPage) = await identity.SendAsync(HttpMethod.Get, $"/api/v1/media/assets?tag={tag}&page=1&pageSize=1&sort=oldest", editor.AccessToken);
        Assert.Equal(2, Data(firstPage).GetProperty("total").GetInt32());
        Assert.Equal([withAlt], [.. Data(firstPage).GetProperty("items").EnumerateArray().Select(i => i.GetProperty("id").GetGuid())]);
        Assert.Equal([without], await ListAsync("page=2&pageSize=1&sort=oldest"));
        Assert.Equal([withAlt, without], await ListAsync("page=1&sort=name"));
        Assert.Equal(HttpStatusCode.BadRequest, (await identity.SendAsync(HttpMethod.Get, $"/api/v1/media/assets?sort=size", editor.AccessToken)).Response.StatusCode);

        Assert.True((await identity.SendAsync(HttpMethod.Post, $"/api/v1/media/assets/{withAlt}/archive", editor.AccessToken, new { })).Response.IsSuccessStatusCode);
        Assert.Equal([without], await ListAsync(""));
        Assert.Equal([withAlt], await ListAsync("archived=true"));
        Assert.True((await Service<IMediaLookup>().FindAsync([withAlt], CancellationToken.None)).ContainsKey(withAlt));
        Assert.True((await identity.SendAsync(HttpMethod.Post, $"/api/v1/media/assets/{withAlt}/restore", editor.AccessToken, new { })).Response.IsSuccessStatusCode);
        Assert.Equal(2, (await ListAsync("")).Count);

        var (_, tags) = await identity.SendAsync(HttpMethod.Get, "/api/v1/media/tags", editor.AccessToken);
        Assert.Contains(Data(tags).EnumerateArray(), t => t.GetProperty("tag").GetString() == tag && t.GetProperty("count").GetInt32() == 2);
    }

    [Fact]
    public async Task Reprocessing_makes_a_new_revision_and_keeps_serving_until_it_is_ready()
    {
        var editor = await identity.CreateStaffAsync("Editor");
        var (_, body) = await UploadAsync(editor.AccessToken, TestImages.Jpeg(700, 500, seed: 9));
        var id = Data(body).GetProperty("id").GetGuid();
        Assert.Equal(HttpStatusCode.Conflict, (await identity.SendAsync(HttpMethod.Post, $"/api/v1/media/assets/{id}/reprocess", editor.AccessToken, new { })).Response.StatusCode);
        await api.PumpOutboxAsync();

        var (again, againBody) = await identity.SendAsync(HttpMethod.Post, $"/api/v1/media/assets/{id}/reprocess", editor.AccessToken, new { });
        Assert.True(again.IsSuccessStatusCode, againBody.ToString());
        Assert.Equal(2, Data(againBody).GetProperty("revision").GetInt32());
        await api.PumpOutboxAsync();

        var ready = await GetAsync(editor.AccessToken, id);
        Assert.Equal("ready", ready.GetProperty("status").GetString());
        Assert.All(ready.GetProperty("variants").EnumerateArray(), v => Assert.Contains($"/v/{id}/2/", v.GetProperty("url").GetString()));
        Assert.Equal(HttpStatusCode.OK, (await api.BrowseAsync($"{ApiFixture.FilesUrl}/v/{id}/1/640.webp")).StatusCode);
    }
}
