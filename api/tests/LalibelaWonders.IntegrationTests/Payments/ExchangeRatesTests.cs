using System.Net;
using System.Text;
using System.Text.Json;
using LalibelaWonders.Modules.Payments.Infrastructure;
using LalibelaWonders.Modules.Payments.Persistence;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace LalibelaWonders.IntegrationTests.Payments;

/// <summary>docs/modules/payments/domain-model.md#display-rates: rates from the feed, kept when it fails, served to the sites.</summary>
[Collection(ApiCollection.Name)]
public sealed class ExchangeRatesTests(ApiFixture api)
{
    private sealed class Feed(Func<HttpResponseMessage> answer) : HttpMessageHandler, IHttpClientFactory
    {
        public int Calls;
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct) { Calls++; return Task.FromResult(answer()); }
        public HttpClient CreateClient(string name) => new(this, disposeHandler: false);
    }

    private static HttpResponseMessage Json(string body) => new(HttpStatusCode.OK) { Content = new StringContent(body, Encoding.UTF8, "application/json") };

    private async Task<int> RunAsync(Feed feed, TimeProvider clock)
    {
        await using var scope = api.Factory.Services.CreateAsyncScope();
        var job = new ExchangeRatesJob(scope.ServiceProvider.GetRequiredService<PaymentsDbContext>(), feed, api.Revalidator,
            new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { ["Payments:RatesUrl"] = "https://rates.example/latest/USD" }).Build(),
            clock, NullLogger<ExchangeRatesJob>.Instance);
        return await job.RunAsync(CancellationToken.None);
    }

    private sealed class Clock(DateTimeOffset now) : TimeProvider { public override DateTimeOffset GetUtcNow() => now; }

    [Fact]
    public async Task Rates_come_from_the_feed_at_most_daily_survive_a_failure_and_are_public()
    {
        var day = new DateTimeOffset(2031, 1, 1, 6, 0, 0, TimeSpan.Zero);
        var feed = new Feed(() => Json("""{"result":"success","rates":{"USD":1,"EUR":0.9123,"GBP":0.7811,"ETB":128.5,"JPY":150}}"""));
        await RunAsync(feed, new Clock(day));
        Assert.Equal(1, feed.Calls);
        Assert.Contains(api.Revalidator.Calls, c => c.Contains("rates"));

        await RunAsync(feed, new Clock(day.AddHours(3)));
        Assert.Equal(1, feed.Calls); // fresh enough: no second fetch

        var broken = new Feed(() => new HttpResponseMessage(HttpStatusCode.BadGateway));
        await RunAsync(broken, new Clock(day.AddDays(2)));
        Assert.Equal(1, broken.Calls);

        var response = await api.Factory.CreateClient().GetAsync("/api/v1/public/payments/rates");
        var data = JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        Assert.Equal("USD", data.GetProperty("base").GetString());
        Assert.Equal(0.9123m, data.GetProperty("rates").GetProperty("EUR").GetDecimal());
        Assert.Equal(128.5m, data.GetProperty("rates").GetProperty("ETB").GetDecimal());
        Assert.False(data.GetProperty("rates").TryGetProperty("JPY", out _));
    }
}
