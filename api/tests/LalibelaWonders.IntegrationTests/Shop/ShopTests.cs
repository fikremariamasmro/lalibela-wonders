using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using LalibelaWonders.Modules.Shop.Infrastructure;
using LalibelaWonders.Modules.Shop.Persistence;
using LalibelaWonders.Shared.Hosting;
using LalibelaWonders.TestSupport;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;
using static LalibelaWonders.IntegrationTests.IdentityClient;

namespace LalibelaWonders.IntegrationTests.Shop;

/// <summary>docs/modules/shop/workflows.md#acceptance-criteria, against the real API and database.</summary>
[Collection(ApiCollection.Name)]
public sealed class ShopTests(ApiFixture api)
{
    private readonly IdentityClient identity = new(api);
    private const string Root = "/api/v1/shop";
    private const string Pub = "/api/v1/public/shop";
    private static int imageCount;

    private static string V(JsonElement record) => record.GetProperty("version").GetString()!;
    private static string Unique(string text) => $"{text} {Guid.NewGuid().ToString("N")[..6]}";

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

    private async Task<JsonElement> Ok(HttpMethod method, string path, string? token = null, object? body = null, HttpStatusCode expected = HttpStatusCode.OK)
    {
        var (status, json) = await Send(method, path, token, body);
        Assert.True(status == expected, $"{method} {path}: {(int)status} {json}");
        return Data(json);
    }

    private async Task<Guid> ImageAsync(string token)
    {
        using var form = new MultipartFormDataContent();
        var file = new ByteArrayContent(TestImages.Jpeg(640 + Interlocked.Increment(ref imageCount), 480, seed: 77));
        file.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");
        form.Add(file, "file", "cross.jpg");
        form.Add(new StringContent("shop"), "scope");
        form.Add(new StringContent("A hand-carved Lalibela cross in olive wood"), "alt");
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/media/assets") { Content = form };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var response = await identity.Http.SendAsync(request);
        var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement;
        Assert.True(response.IsSuccessStatusCode, body.ToString());
        return Data(body).GetProperty("id").GetGuid();
    }

    /// <summary>A published product with one variant and <paramref name="stock"/> pieces, shipping to Germany, and the
    /// shop's payment instructions. Returns the variant id and the product's English address.</summary>
    private async Task<(Guid Variant, string Slug)> ShopReadyAsync(string token, int stock, int priceCents = 12_000)
    {
        var category = await Ok(HttpMethod.Post, $"{Root}/categories", token, new
        {
            code = $"C{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}", sortOrder = 1, active = true,
            texts = new Dictionary<string, object> { ["en"] = new { name = Unique("Crosses"), summary = "Hand-carved crosses.", status = "reviewed" } },
        }, HttpStatusCode.Created);
        var created = await Ok(HttpMethod.Post, $"{Root}/products", token, new { title = Unique("Lalibela hand cross"), categoryId = category.GetProperty("id").GetGuid() }, HttpStatusCode.Created);
        var id = created.GetProperty("id").GetGuid();
        var p = await Ok(HttpMethod.Get, $"{Root}/products/{id}", token);
        p = await Ok(HttpMethod.Put, $"{Root}/products/{id}", token, new
        {
            version = V(p), code = p.GetProperty("code").GetString(), categoryId = category.GetProperty("id").GetGuid(), materials = new[] { "olive wood" },
            hsCode = "4420.10", coverImageId = await ImageAsync(token), galleryImageIds = Array.Empty<Guid>(), featured = true, sortOrder = 1,
        });
        var sku = $"X{Guid.NewGuid().ToString("N")[..10].ToUpperInvariant()}";
        p = await Ok(HttpMethod.Put, $"{Root}/products/{id}/variants", token, new { version = V(p), variants = new[] { new { sku, option = "Small", priceCents, weightGrams = 400, active = true } } });
        var variant = p.GetProperty("variants")[0].GetProperty("id").GetGuid();
        var title = p.GetProperty("texts").GetProperty("en").GetProperty("title").GetString();
        var (notReady, _) = await Send(HttpMethod.Post, $"{Root}/products/{id}/publish", token);
        Assert.Equal(HttpStatusCode.BadRequest, notReady);
        p = await Ok(HttpMethod.Put, $"{Root}/products/{id}/translations/en", token, new
            { version = V(p), status = "reviewed", texts = new { title, summary = "A small cross carved by hand in Lalibela.", body = "Each one is unique." } });
        await Ok(HttpMethod.Post, $"{Root}/variants/{variant}/stock", token, new { change = stock, reason = "received", note = "First batch" });
        p = await Ok(HttpMethod.Post, $"{Root}/products/{id}/publish", token);
        Assert.Equal("published", p.GetProperty("status").GetString());

        var europe = new { name = "Europe", countries = new[] { "DE", "FR", "GB" }, active = true, rates = new object[]
        {
            new { method = "standard", maxWeightGrams = 2000, priceCents = 3_500, daysMin = 10, daysMax = 20 },
            new { method = "express", maxWeightGrams = 2000, priceCents = 6_500, daysMin = 3, daysMax = 5 },
        } };
        // Without a rest-of-the-world zone some countries couldn't order: refused.
        var refused = await Send(HttpMethod.Put, $"{Root}/shipping", token, new { zones = new object[] { europe } });
        Assert.Equal(HttpStatusCode.BadRequest, refused.Status);
        await Ok(HttpMethod.Put, $"{Root}/shipping", token, new
        {
            zones = new object[]
            {
                europe,
                new { name = "Rest of the world", countries = new[] { "*" }, active = true, rates = new object[]
                {
                    new { method = "standard", maxWeightGrams = 2000, priceCents = 5_500, daysMin = 14, daysMax = 30 },
                } },
            },
        });
        var current = await Ok(HttpMethod.Get, "/api/v1/payments/instructions/shop", token);
        await Ok(HttpMethod.Put, "/api/v1/payments/instructions/shop", token, new { version = V(current), bankName = "Commercial Bank of Ethiopia", accountNumber = "1000999888777", texts = new Dictionary<string, string?>() });
        return (variant, p.GetProperty("texts").GetProperty("en").GetProperty("slug").GetString()!);
    }

    private static object Checkout(Guid variant, int quantity, string email) => new
    {
        locale = "de", name = "Anna Schmidt", email, phone = "+49 170 1234567", method = "standard", consent = true,
        address = new { name = "Anna Schmidt", line1 = "Hauptstraße 1", city = "Berlin", postalCode = "10115", country = "DE" },
        lines = new[] { new { variantId = variant, quantity } },
    };

    private static string Email() => $"buyer-{Guid.NewGuid():N}@example.com";

    [Fact]
    public async Task A_customer_buys_pays_and_follows_the_order_to_delivery()
    {
        var admin = await identity.AdminAsync();
        var (variant, slug) = await ShopReadyAsync(admin.AccessToken, stock: 3);

        var page = await Ok(HttpMethod.Get, $"{Pub}/products/{slug}?locale=de");
        Assert.Equal(3, page.GetProperty("variants")[0].GetProperty("available").GetInt32());
        var quote = await Ok(HttpMethod.Post, $"{Pub}/shipping/quote", null, new { country = "DE", lines = new[] { new { variantId = variant, quantity = 2 } } }, HttpStatusCode.OK);
        Assert.Equal(1100, quote.GetProperty("weightGrams").GetInt32());
        Assert.Equal(new[] { "standard", "express" }, quote.GetProperty("options").EnumerateArray().Select(o => o.GetProperty("method").GetString()));
        var faraway = await Ok(HttpMethod.Post, $"{Pub}/shipping/quote", null, new { country = "US", lines = new[] { new { variantId = variant, quantity = 2 } } }, HttpStatusCode.OK);
        Assert.Equal(5_500, faraway.GetProperty("options")[0].GetProperty("priceCents").GetInt32());

        var email = Email();
        var placed = await Ok(HttpMethod.Post, $"{Pub}/orders", null, Checkout(variant, 2, email), HttpStatusCode.Created);
        var reference = placed.GetProperty("reference").GetString()!;
        var token = placed.GetProperty("trackingToken").GetString()!;
        Assert.Matches(@"^LWS-\d{4}-\d{4}$", reference);
        var mail = await identity.LatestFieldsAsync("shop.order_placed", email);
        Assert.NotNull(mail);
        Assert.False(mail!.ContainsKey("instructions")); // shipping is an estimate: no payment asked for yet
        Assert.Contains("US$ 275,00", mail["total"]);
        Assert.Contains(token, mail["track"]);
        var tracked = await Ok(HttpMethod.Get, $"{Pub}/orders/track/{token}?locale=de");
        Assert.False(tracked.GetProperty("shippingConfirmed").GetBoolean());
        Assert.Equal(JsonValueKind.Null, tracked.GetProperty("instructions").ValueKind);

        // Only one is left: a second customer can't have two.
        var (sold, _) = await Send(HttpMethod.Post, $"{Pub}/orders", null, Checkout(variant, 2, Email()));
        Assert.Equal(HttpStatusCode.Conflict, sold);

        var manager = await identity.CreateStaffAsync("ShopManager");
        var list = await Ok(HttpMethod.Get, $"{Root}/orders?search={reference}", manager.AccessToken);
        var orderId = Assert.Single(list.GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid();
        var order = await Ok(HttpMethod.Get, $"{Root}/orders/{orderId}", manager.AccessToken);
        Assert.Equal(27_500, order.GetProperty("totalCents").GetInt32());
        Assert.Contains("confirmShipping", order.GetProperty("actions").EnumerateArray().Select(a => a.GetString()));

        // Staff weigh the parcel and check today's rate: US$ 42 instead of the US$ 35 estimate.
        Assert.Equal(HttpStatusCode.BadRequest, (await Send(HttpMethod.Post, $"{Root}/orders/{orderId}/shipping", manager.AccessToken, new { version = V(order), shippingCents = -1 })).Status);
        order = await Ok(HttpMethod.Post, $"{Root}/orders/{orderId}/shipping", manager.AccessToken, new { version = V(order), shippingCents = 4_200, note = "Zwei Pakete." });
        Assert.Equal(28_200, order.GetProperty("totalCents").GetInt32());
        Assert.NotEqual(JsonValueKind.Null, order.GetProperty("shippingConfirmedAtUtc").ValueKind);
        var confirmed = await identity.LatestFieldsAsync("shop.shipping_confirmed", email);
        Assert.NotNull(confirmed);
        Assert.Contains("1000999888777", confirmed!["instructions"]);
        Assert.Contains("US$ 282,00", confirmed["due"]);
        Assert.Equal("Zwei Pakete.", confirmed["note"]);
        Assert.True((await Ok(HttpMethod.Get, $"{Pub}/orders/track/{token}?locale=de")).GetProperty("shippingConfirmed").GetBoolean());

        await Ok(HttpMethod.Post, "/api/v1/payments/payments", manager.AccessToken,
            new { ownerType = "order", ownerId = orderId, amountCents = 28_200, currency = "USD", method = "bank_transfer", reference = $"TT{Guid.NewGuid():N}"[..14] }, HttpStatusCode.Created);
        await api.PumpOutboxAsync();
        order = await Ok(HttpMethod.Get, $"{Root}/orders/{orderId}", manager.AccessToken);
        Assert.Equal("paid", order.GetProperty("status").GetString());
        Assert.NotNull(await identity.LatestFieldsAsync("shop.order_paid", email));
        Assert.Equal(HttpStatusCode.Conflict, (await Send(HttpMethod.Post, $"{Root}/orders/{orderId}/shipping", manager.AccessToken, new { version = V(order), shippingCents = 100 })).Status);

        var (early, _) = await Send(HttpMethod.Post, $"{Root}/orders/{orderId}/ship", manager.AccessToken, new { version = V(order), carrier = "DHL", trackingNumber = "123" });
        Assert.Equal(HttpStatusCode.Conflict, early);
        order = await Ok(HttpMethod.Put, $"{Root}/orders/{orderId}/checklist", manager.AccessToken,
            new { version = V(order), items = new Dictionary<string, bool> { ["handmade"] = true, ["receipt"] = true, ["customs"] = true, ["photos"] = true } });
        Assert.Equal("cleared", order.GetProperty("status").GetString());
        order = await Ok(HttpMethod.Post, $"{Root}/orders/{orderId}/pack", manager.AccessToken, new { version = V(order) });
        order = await Ok(HttpMethod.Post, $"{Root}/orders/{orderId}/ship", manager.AccessToken, new { version = V(order), carrier = "DHL Express", trackingNumber = "JD014600003828" });
        Assert.Equal("JD014600003828", (await identity.LatestFieldsAsync("shop.order_shipped", email))!["tracking"]);
        order = await Ok(HttpMethod.Post, $"{Root}/orders/{orderId}/deliver", manager.AccessToken, new { version = V(order) });
        Assert.Equal("delivered", order.GetProperty("status").GetString());
        Assert.Contains($"/order/{token}", (await identity.LatestFieldsAsync("shop.order_delivered", email))!["track"]);

        tracked = await Ok(HttpMethod.Get, $"{Pub}/orders/track/{token}?locale=de");
        Assert.Equal("delivered", tracked.GetProperty("status").GetString());
        Assert.Equal("DHL Express", tracked.GetProperty("carrier").GetString());
        Assert.Equal(HttpStatusCode.NotFound, (await Send(HttpMethod.Get, $"{Pub}/orders/track/{new string('x', 43)}")).Status);

        // Sold: one left on hand, none reserved.
        page = await Ok(HttpMethod.Get, $"{Pub}/products/{slug}?locale=en");
        Assert.Equal(1, page.GetProperty("variants")[0].GetProperty("available").GetInt32());
    }

    [Fact]
    public async Task An_unpaid_order_expires_once_its_shipping_is_confirmed_and_its_stock_is_back_on_sale()
    {
        var admin = await identity.AdminAsync();
        var (variant, slug) = await ShopReadyAsync(admin.AccessToken, stock: 1);
        var email = Email();
        var placed = await Ok(HttpMethod.Post, $"{Pub}/orders", null, Checkout(variant, 1, email), HttpStatusCode.Created);
        Assert.Equal(0, (await Ok(HttpMethod.Get, $"{Pub}/products/{slug}?locale=en")).GetProperty("variants")[0].GetProperty("available").GetInt32());

        await using (var scope = api.Factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ShopDbContext>();
            var job = scope.ServiceProvider.GetServices<IRecurringJob>().OfType<ReservationsJob>().Single();
            var order = await db.Orders.FirstAsync(o => o.Reference == placed.GetProperty("reference").GetString());
            order.ReservedUntilUtc = DateTimeOffset.UtcNow.AddMinutes(-1);
            await db.SaveChangesAsync();
            await job.RunAsync(CancellationToken.None);
            Assert.Null(await identity.LatestFieldsAsync("shop.order_cancelled", email)); // staff haven't confirmed the shipping: the customer wasn't asked to pay

            order.ShippingConfirmedAtUtc = DateTimeOffset.UtcNow.AddDays(-3);
            await db.SaveChangesAsync();
            await job.RunAsync(CancellationToken.None);
        }
        Assert.NotNull(await identity.LatestFieldsAsync("shop.order_cancelled", email));
        Assert.Equal(1, (await Ok(HttpMethod.Get, $"{Pub}/products/{slug}?locale=en")).GetProperty("variants")[0].GetProperty("available").GetInt32());
    }

    [Fact]
    public async Task Roles_get_only_what_they_may_do_and_checkout_checks_its_input()
    {
        var editor = await identity.CreateStaffAsync("Editor");
        var guide = await identity.CreateStaffAsync("Guide");
        Assert.Equal(HttpStatusCode.OK, (await Send(HttpMethod.Get, $"{Root}/products", editor.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await Send(HttpMethod.Get, $"{Root}/orders", editor.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await Send(HttpMethod.Put, $"{Root}/shipping", editor.AccessToken, new { zones = Array.Empty<object>() })).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await Send(HttpMethod.Get, $"{Root}/products", guide.AccessToken)).Status);

        var (bad, problems) = await Send(HttpMethod.Post, $"{Pub}/orders", null, new { locale = "xx", name = "", email = "nope", method = "rocket", consent = false, lines = Array.Empty<object>(), address = new { } });
        Assert.Equal(HttpStatusCode.BadRequest, bad);
        foreach (var f in new[] { "locale", "name", "email", "method", "consent", "lines", "address.line1", "address.country" })
            Assert.True(problems.GetProperty("errors").TryGetProperty(f, out _), f);
    }
}
