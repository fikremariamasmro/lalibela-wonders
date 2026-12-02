using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using LalibelaWonders.Shared.Http;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace LalibelaWonders.IntegrationTests.Bookings;

/// <summary>docs/standards/security.md: with Turnstile configured, the public forms need a token Cloudflare confirms.</summary>
[Collection(ApiCollection.Name)]
public sealed class TurnstileTests(ApiFixture api)
{
    private sealed class Fake : ITurnstile
    {
        public bool Required => true;
        public Task<bool> VerifyAsync(string? token, string? remoteIp, CancellationToken ct) => Task.FromResult(token == "cloudflare-ok");
    }

    [Fact]
    public async Task An_enquiry_without_a_confirmed_token_is_refused()
    {
        using var factory = api.Factory.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.AddSingleton<ITurnstile, Fake>()));
        using var http = factory.CreateClient();
        object Enquiry(string? turnstile) => new
        {
            name = "Robot Test", email = $"bot-{Guid.NewGuid():N}@example.com", locale = "en", flexibleDates = true, adults = 2, children = 0, consent = true, turnstile,
        };
        var refused = await http.PostAsJsonAsync("/api/v1/public/bookings/enquiries", Enquiry(null));
        Assert.Equal(HttpStatusCode.BadRequest, refused.StatusCode);
        var body = JsonDocument.Parse(await refused.Content.ReadAsStringAsync()).RootElement;
        Assert.True(body.GetProperty("errors").TryGetProperty("turnstile", out _));
        Assert.Equal(HttpStatusCode.BadRequest, (await http.PostAsJsonAsync("/api/v1/public/bookings/enquiries", Enquiry("forged"))).StatusCode);
        Assert.Equal(HttpStatusCode.Created, (await http.PostAsJsonAsync("/api/v1/public/bookings/enquiries", Enquiry("cloudflare-ok"))).StatusCode);
    }
}
