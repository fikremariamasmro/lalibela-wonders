using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace LalibelaWonders.Shared.Http;

/// <summary>Cloudflare Turnstile on the public forms (docs/standards/security.md). Without <c>Turnstile:SecretKey</c> every
/// token passes, so local runs and tests need none; with it, a form must carry a token Cloudflare confirms.</summary>
public interface ITurnstile
{
    bool Required { get; }
    Task<bool> VerifyAsync(string? token, string? remoteIp, CancellationToken ct);
}

internal sealed class CloudflareTurnstile(IHttpClientFactory http, IConfiguration configuration, ILogger<CloudflareTurnstile> log) : ITurnstile
{
    public const string Client = "turnstile";
    private string? Secret => configuration["Turnstile:SecretKey"] is { Length: > 0 } s ? s : null;

    public bool Required => Secret is not null;

    public async Task<bool> VerifyAsync(string? token, string? remoteIp, CancellationToken ct)
    {
        if (Secret is not { } secret) return true;
        if (string.IsNullOrWhiteSpace(token) || token.Length > 2048) return false;
        var form = new Dictionary<string, string> { ["secret"] = secret, ["response"] = token };
        if (!string.IsNullOrEmpty(remoteIp)) form["remoteip"] = remoteIp;
        try
        {
            using var response = await http.CreateClient(Client).PostAsync("https://challenges.cloudflare.com/turnstile/v0/siteverify", new FormUrlEncodedContent(form), ct);
            var answer = await response.Content.ReadFromJsonAsync<Answer>(ct);
            return answer?.Success == true;
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or System.Text.Json.JsonException)
        {
            // Cloudflare unreachable: refuse rather than wave robots through; the form says to try again or use WhatsApp.
            log.LogWarning(e, "Turnstile couldn't be checked.");
            return false;
        }
    }

    private sealed record Answer([property: JsonPropertyName("success")] bool Success);
}

public static class TurnstileRegistration
{
    public static IServiceCollection AddTurnstile(this IServiceCollection services)
    {
        services.AddHttpClient(CloudflareTurnstile.Client, c => c.Timeout = TimeSpan.FromSeconds(10));
        services.AddSingleton<ITurnstile, CloudflareTurnstile>();
        return services;
    }
}
