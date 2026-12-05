using System.Net;
using System.Text.Json;
using LalibelaWonders.Senders.Revalidation;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace LalibelaWonders.UnitTests.Revalidation;

public sealed class IndexNowJobTests
{
    private const string Key = "0123456789abcdef0123456789abcdef";

    /// <summary>The public sites' sitemaps (by internal host) and IndexNow, which records what it is sent.</summary>
    private sealed class Net : HttpMessageHandler
    {
        public Dictionary<string, string> Sitemaps { get; } = [];
        public HashSet<string> Down { get; } = [];
        public HttpStatusCode IndexNowAnswer { get; set; } = HttpStatusCode.OK;
        public List<JsonElement> Sent { get; } = [];

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            var host = request.RequestUri!.Host;
            if (host == "api.indexnow.org")
            {
                Sent.Add(JsonDocument.Parse(await request.Content!.ReadAsStringAsync(ct)).RootElement.Clone());
                return new HttpResponseMessage(IndexNowAnswer);
            }
            if (Down.Contains(host)) return new HttpResponseMessage(HttpStatusCode.BadGateway);
            return new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(Sitemaps[host]) };
        }
    }

    private static string Sitemap(params (string Loc, string Mod)[] urls) =>
        $"""<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{string.Concat(urls.Select(u => $"<url><loc>{u.Loc}</loc><lastmod>{u.Mod}</lastmod></url>"))}</urlset>""";

    private static (IndexNowJob Job, Net Net) Make(bool enabled = true)
    {
        var net = new Net();
        net.Sitemaps["web"] = Sitemap(("https://lw.example/en", "2026-12-01"), ("https://lw.example/en/tours", "2026-12-01"));
        net.Sitemaps["shop"] = Sitemap(("https://shop.lw.example/en", "2026-12-01"));
        var sites = new RevalidationOptions([new Uri("http://web:3000/"), new Uri("http://shop:3000/")], "secret");
        var job = new IndexNowJob(new HttpClient(net), new IndexNowOptions(Key, enabled), sites, new SitemapMemory(), NullLogger<IndexNowJob>.Instance);
        return (job, net);
    }

    private static string[] Urls(JsonElement sent) => [.. sent.GetProperty("urlList").EnumerateArray().Select(u => u.GetString()!)];

    [Fact]
    public async Task First_run_only_takes_note()
    {
        var (job, net) = Make();
        await job.RunAsync(CancellationToken.None);
        Assert.Empty(net.Sent);
    }

    [Fact]
    public async Task Sends_new_and_changed_addresses_per_host_with_the_key()
    {
        var (job, net) = Make();
        await job.RunAsync(CancellationToken.None);
        net.Sitemaps["web"] = Sitemap(("https://lw.example/en", "2026-12-01"), ("https://lw.example/en/tours", "2026-12-05"), ("https://lw.example/en/tours/new", "2026-12-05"));
        await job.RunAsync(CancellationToken.None);

        var sent = Assert.Single(net.Sent);
        Assert.Equal("lw.example", sent.GetProperty("host").GetString());
        Assert.Equal(Key, sent.GetProperty("key").GetString());
        Assert.Equal("https://lw.example/indexnow-key.txt", sent.GetProperty("keyLocation").GetString());
        Assert.Equal(["https://lw.example/en/tours", "https://lw.example/en/tours/new"], Urls(sent));

        await job.RunAsync(CancellationToken.None);
        Assert.Single(net.Sent);
    }

    [Fact]
    public async Task A_site_that_is_down_does_not_make_its_pages_look_new()
    {
        var (job, net) = Make();
        await job.RunAsync(CancellationToken.None);
        net.Down.Add("shop");
        await job.RunAsync(CancellationToken.None);
        net.Down.Clear();
        await job.RunAsync(CancellationToken.None);
        Assert.Empty(net.Sent);
    }

    [Fact]
    public async Task A_refused_send_is_tried_again()
    {
        var (job, net) = Make();
        await job.RunAsync(CancellationToken.None);
        net.Sitemaps["shop"] = Sitemap(("https://shop.lw.example/en", "2026-12-01"), ("https://shop.lw.example/en/products/cross", "2026-12-05"));
        net.IndexNowAnswer = HttpStatusCode.TooManyRequests;
        await job.RunAsync(CancellationToken.None);
        net.IndexNowAnswer = HttpStatusCode.Accepted;
        await job.RunAsync(CancellationToken.None);

        Assert.Equal(2, net.Sent.Count);
        Assert.Equal(["https://shop.lw.example/en/products/cross"], Urls(net.Sent[1]));
    }

    [Fact]
    public async Task Does_nothing_unless_enabled()
    {
        var (job, net) = Make(enabled: false);
        await job.RunAsync(CancellationToken.None);
        net.Sitemaps["web"] = Sitemap(("https://lw.example/en/new", "2026-12-05"));
        await job.RunAsync(CancellationToken.None);
        Assert.Empty(net.Sent);
    }

    [Theory]
    [InlineData("production", Key, true)]
    [InlineData("test", Key, false)]
    [InlineData("production", "", false)]
    public void Enabled_only_in_production_with_a_key(string environment, string key, bool enabled)
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["LW_ENVIRONMENT"] = environment, ["IndexNow:Key"] = key }).Build();
        Assert.Equal(enabled, IndexNowOptions.From(configuration).Enabled);
    }
}
