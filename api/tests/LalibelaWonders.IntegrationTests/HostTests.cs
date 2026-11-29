using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using LalibelaWonders.Shared.Observability;
using Xunit;

namespace LalibelaWonders.IntegrationTests;

[Collection(ApiCollection.Name)]
public sealed class HostTests(ApiFixture api)
{
    [Fact]
    public async Task Liveness_and_readiness_answer()
    {
        var client = api.Factory.CreateClient();
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/health")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/health/ready")).StatusCode);
    }

    [Fact]
    public async Task Every_response_carries_the_api_security_headers()
    {
        var response = await api.Factory.CreateClient().GetAsync("/api/v1/meta");
        Assert.Equal("nosniff", response.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Equal("DENY", response.Headers.GetValues("X-Frame-Options").Single());
        Assert.Equal("no-referrer", response.Headers.GetValues("Referrer-Policy").Single());
        Assert.Contains("noindex", response.Headers.GetValues("X-Robots-Tag").Single());
        Assert.Contains("default-src 'none'", response.Content.Headers.Contains("Content-Security-Policy")
            ? response.Content.Headers.GetValues("Content-Security-Policy").Single()
            : response.Headers.GetValues("Content-Security-Policy").Single());
        Assert.Equal("no-store", response.Headers.CacheControl?.ToString());
        Assert.False(response.Headers.Contains("Server"));
    }

    [Fact]
    public async Task A_well_formed_correlation_id_is_echoed_and_a_bad_one_replaced()
    {
        var client = api.Factory.CreateClient();
        var good = new HttpRequestMessage(HttpMethod.Get, "/api/v1/meta");
        good.Headers.Add(Correlation.Header, "test-correlation-1");
        Assert.Equal("test-correlation-1", (await client.SendAsync(good)).Headers.GetValues(Correlation.Header).Single());

        var bad = new HttpRequestMessage(HttpMethod.Get, "/api/v1/meta");
        bad.Headers.Add(Correlation.Header, "<bad id>");
        Assert.NotEqual("<bad id>", (await client.SendAsync(bad)).Headers.GetValues(Correlation.Header).Single());
    }

    [Fact]
    public async Task Meta_answers_in_the_envelope()
    {
        var body = await api.Factory.CreateClient().GetFromJsonAsync<JsonElement>("/api/v1/meta");
        Assert.True(body.GetProperty("success").GetBoolean());
        Assert.Equal("development", body.GetProperty("data").GetProperty("environment").GetString());
        Assert.False(string.IsNullOrEmpty(body.GetProperty("correlationId").GetString()));
    }

    [Fact]
    public async Task An_unknown_route_is_a_404_in_the_envelope()
    {
        var response = await api.Factory.CreateClient().GetAsync("/api/v1/nothing-here");
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.False(body.GetProperty("success").GetBoolean());
        Assert.Equal("not_found", body.GetProperty("code").GetString());
    }

    [Fact]
    public async Task Robots_are_told_to_keep_out()
    {
        var text = await api.Factory.CreateClient().GetStringAsync("/robots.txt");
        Assert.Contains("Disallow: /", text);
    }
}
