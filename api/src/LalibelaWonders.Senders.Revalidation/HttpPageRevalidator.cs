using System.Net.Http.Headers;
using System.Net.Http.Json;
using LalibelaWonders.Shared.Revalidation;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace LalibelaWonders.Senders.Revalidation;

/// <summary>Where and how to tell the public apps (docs/standards/revalidation.md#settings).</summary>
public sealed record RevalidationOptions(IReadOnlyList<Uri> Targets, string? Secret)
{
    public static RevalidationOptions From(IConfiguration configuration) => new(
        [.. (configuration.GetSection("Revalidation:Targets").Get<string[]>() ?? [])
            .Where(t => !string.IsNullOrWhiteSpace(t)).Select(t => new Uri(t.Trim().TrimEnd('/') + "/"))],
        string.IsNullOrWhiteSpace(configuration["Revalidation:Secret"]) ? null : configuration["Revalidation:Secret"]!.Trim());
}

/// <summary>Posts the tags to every app's <c>/api/revalidate</c>. All apps are told even when one fails;
/// then the failure is thrown, so the outbox tries again (telling an app twice is harmless).</summary>
internal sealed class HttpPageRevalidator(HttpClient http, RevalidationOptions options, ILogger<HttpPageRevalidator> logger) : IPageRevalidator
{
    public const int MaxTagsPerRequest = 100;

    public async Task RevalidateAsync(IReadOnlyCollection<string> tags, CancellationToken ct)
    {
        if (tags.Count == 0) return;
        if (options.Targets.Count == 0 || options.Secret is null)
        {
            logger.LogWarning("Revalidation isn't configured; {Count} tags not sent", tags.Count);
            return;
        }
        var failures = new List<string>();
        foreach (var target in options.Targets)
        foreach (var batch in tags.Distinct(StringComparer.Ordinal).Chunk(MaxTagsPerRequest))
        {
            try
            {
                using var request = new HttpRequestMessage(HttpMethod.Post, new Uri(target, "api/revalidate")) { Content = JsonContent.Create(new { tags = batch }) };
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", options.Secret);
                using var response = await http.SendAsync(request, ct);
                if (!response.IsSuccessStatusCode) failures.Add($"{target.Authority} answered {(int)response.StatusCode}");
            }
            catch (Exception e) when (e is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
            {
                failures.Add($"{target.Authority}: {e.Message}");
            }
        }
        if (failures.Count > 0) throw new HttpRequestException($"Revalidation failed: {string.Join("; ", failures)}");
        logger.LogInformation("Revalidated {Count} tags on {Apps} apps", tags.Count, options.Targets.Count);
    }
}

public static class RevalidationRegistration
{
    public static IServiceCollection AddPageRevalidation(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddSingleton(RevalidationOptions.From(configuration));
        services.AddHttpClient<IPageRevalidator, HttpPageRevalidator>(client => client.Timeout = TimeSpan.FromSeconds(10));
        return services;
    }
}
