using System.Net.Http.Json;
using System.Xml.Linq;
using LalibelaWonders.Shared.Configuration;
using LalibelaWonders.Shared.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace LalibelaWonders.Senders.Revalidation;

/// <summary>IndexNow settings (docs/standards/seo-and-ai.md#index-control): the key every public site serves at
/// <c>/indexnow-key.txt</c>, and whether this deployment may ping at all (production only).</summary>
public sealed record IndexNowOptions(string? Key, bool Enabled)
{
    public const string Endpoint = "https://api.indexnow.org/indexnow";

    public static IndexNowOptions From(IConfiguration configuration)
    {
        var key = configuration["IndexNow:Key"]?.Trim();
        return new(string.IsNullOrEmpty(key) ? null : key, !string.IsNullOrEmpty(key) && AppEnvironment.From(configuration) == DeploymentKind.Production);
    }
}

/// <summary>What the sitemaps said last time, kept for the worker's lifetime.</summary>
internal sealed class SitemapMemory
{
    public Dictionary<string, string>? Seen { get; set; }
}

/// <summary>
/// Every 30 minutes, in production: reads the public sites' sitemaps over the internal network and sends the addresses
/// that are new or have a newer <c>lastmod</c> to IndexNow (Bing, Yandex, Seznam, Naver and others share it), one request
/// per host. The first run after the worker starts only remembers what is there; the whole set is sent once at launch
/// with <c>scripts/seo/indexnow-submit.sh</c>.
/// </summary>
internal sealed class IndexNowJob(HttpClient http, IndexNowOptions options, RevalidationOptions sites, SitemapMemory memory, ILogger<IndexNowJob> logger) : IRecurringJob
{
    private static readonly XNamespace Ns = "http://www.sitemaps.org/schemas/sitemap/0.9";

    public string Name => "seo.indexnow";
    public TimeSpan Interval => TimeSpan.FromMinutes(30);
    public int BatchSize => 1;

    public async Task<int> RunAsync(CancellationToken ct)
    {
        if (!options.Enabled || sites.Targets.Count == 0) return 0;
        var now = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var target in sites.Targets)
        {
            try
            {
                var xml = XDocument.Parse(await http.GetStringAsync(new Uri(target, "sitemap.xml"), ct));
                foreach (var url in xml.Root?.Elements(Ns + "url") ?? [])
                    if (url.Element(Ns + "loc")?.Value.Trim() is { Length: > 0 } loc) now[loc] = url.Element(Ns + "lastmod")?.Value.Trim() ?? "";
            }
            catch (Exception e) when (e is HttpRequestException or TaskCanceledException or System.Xml.XmlException && !ct.IsCancellationRequested)
            {
                // Nothing is compared or remembered until every site answers: a site that is down for a moment would
                // otherwise look emptied, and every one of its pages "new" when it comes back.
                logger.LogWarning("IndexNow: {Site}'s sitemap couldn't be read, trying again next time: {Message}", target.Authority, e.Message);
                return 0;
            }
        }

        var previous = memory.Seen;
        memory.Seen = now;
        if (previous is null) return 0;
        var changed = now.Where(x => !previous.TryGetValue(x.Key, out var mod) || mod != x.Value).Select(x => x.Key).ToList();
        foreach (var group in changed.GroupBy(u => new Uri(u).Host))
        {
            var host = group.Key;
            var urls = group.Take(10_000).ToList();
            bool sent;
            try
            {
                using var response = await http.PostAsJsonAsync(IndexNowOptions.Endpoint,
                    new { host, key = options.Key, keyLocation = $"https://{host}/indexnow-key.txt", urlList = urls }, ct);
                sent = response.IsSuccessStatusCode;
                if (sent) logger.LogInformation("IndexNow: {Count} addresses on {Host} sent", urls.Count, host);
                else logger.LogWarning("IndexNow: {Host} answered {Status}", host, (int)response.StatusCode);
            }
            catch (Exception e) when (e is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
            {
                logger.LogWarning("IndexNow: sending {Host} failed: {Message}", host, e.Message);
                sent = false;
            }
            // Not sent: put back what was known before, so the same addresses count as changed next time.
            if (!sent)
                foreach (var url in urls)
                    if (previous.TryGetValue(url, out var mod)) now[url] = mod; else now.Remove(url);
        }
        return 0;
    }
}

public static class IndexNowRegistration
{
    /// <summary>The worker's IndexNow job; needs <see cref="RevalidationRegistration.AddPageRevalidation"/> for the sites.</summary>
    public static IServiceCollection AddIndexNow(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddSingleton(IndexNowOptions.From(configuration));
        services.AddSingleton<SitemapMemory>();
        services.AddHttpClient<IndexNowJob>(c => { c.Timeout = TimeSpan.FromSeconds(30); c.DefaultRequestHeaders.UserAgent.ParseAdd("LalibelaWonders/1.0"); });
        services.AddScoped<IRecurringJob>(sp => sp.GetRequiredService<IndexNowJob>());
        return services;
    }
}
