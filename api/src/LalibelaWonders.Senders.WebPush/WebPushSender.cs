using System.Net;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text.Json;
using LalibelaWonders.Shared.Notifications;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace LalibelaWonders.Senders.WebPush;

/// <summary>Web Push to staff devices: the payload (title, body, link) encrypted for the
/// subscription and signed with the platform's VAPID key. Only known push services are called.</summary>
public sealed class WebPushSender(HttpClient http, WebPushSettings settings, TimeProvider clock) : INotificationSender, IDisposable
{
    private readonly ECDsa vapid = WebPushCrypto.VapidKey(settings.PublicKey, settings.PrivateKey);

    public string Channel => NotificationChannels.Push;
    public string Name => "webpush";

    public async Task<ChannelResult> SendAsync(ChannelMessage message, CancellationToken ct)
    {
        if (message.Push is not { } target || !PushServices.IsAllowed(target.Endpoint))
            return ChannelResult.Rejected("The push endpoint isn't a known push service.");

        byte[] body;
        try
        {
            var payload = JsonSerializer.SerializeToUtf8Bytes(new { title = message.Subject ?? "Lalibela Wonders", body = message.TextBody, url = message.Link });
            body = WebPushCrypto.Encrypt(payload, WebPushCrypto.FromBase64Url(target.P256dh), WebPushCrypto.FromBase64Url(target.Auth));
        }
        catch (Exception ex) when (ex is ArgumentException or FormatException or CryptographicException)
        {
            return ChannelResult.Expired($"The subscription's keys are unusable: {ex.Message}");
        }

        var endpoint = new Uri(target.Endpoint);
        using var request = new HttpRequestMessage(HttpMethod.Post, endpoint) { Content = new ByteArrayContent(body) };
        request.Content.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        request.Content.Headers.ContentEncoding.Add("aes128gcm");
        request.Headers.Add("TTL", "86400");
        request.Headers.Add("Urgency", "normal");
        var token = WebPushCrypto.VapidToken($"{endpoint.Scheme}://{endpoint.Host}", settings.Subject, vapid, clock.GetUtcNow());
        request.Headers.TryAddWithoutValidation("Authorization", $"vapid t={token}, k={settings.PublicKey}");

        try
        {
            using var response = await http.SendAsync(request, ct);
            var status = (int)response.StatusCode;
            return response.StatusCode switch
            {
                _ when response.IsSuccessStatusCode => ChannelResult.Sent($"{status} accepted by {endpoint.Host}"),
                HttpStatusCode.NotFound or HttpStatusCode.Gone => ChannelResult.Expired($"{status}: the subscription has expired"),
                HttpStatusCode.TooManyRequests => ChannelResult.Throttle($"{status} from {endpoint.Host}"),
                _ when status >= 500 => ChannelResult.TryAgain($"{status} from {endpoint.Host}"),
                _ => ChannelResult.Rejected($"{status} from {endpoint.Host}"),
            };
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            return ChannelResult.TryAgain(ex.Message);
        }
    }

    public void Dispose() => vapid.Dispose();
}

public sealed record WebPushSettings(string PublicKey, string PrivateKey, string Subject)
{
    public static WebPushSettings? From(IConfiguration configuration)
    {
        var publicKey = configuration["WebPush:PublicKey"];
        var privateKey = configuration["WebPush:PrivateKey"];
        if (string.IsNullOrWhiteSpace(publicKey) || string.IsNullOrWhiteSpace(privateKey)) return null;
        return new WebPushSettings(publicKey.Trim(), privateKey.Trim(), configuration["WebPush:Subject"] ?? "mailto:hello@lalibelawonderstours.com");
    }
}

public static class WebPushSenderRegistration
{
    /// <summary>Registers the sender when VAPID keys are configured; without them, push deliveries wait.</summary>
    public static IServiceCollection AddWebPushSender(this IServiceCollection services, IConfiguration configuration)
    {
        if (WebPushSettings.From(configuration) is not { } settings) return services;
        services.AddSingleton(settings);
        services.AddHttpClient<WebPushSender>(c => c.Timeout = TimeSpan.FromSeconds(15));
        services.AddTransient<INotificationSender>(sp => sp.GetRequiredService<WebPushSender>());
        return services;
    }
}
