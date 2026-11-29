using LalibelaWonders.Shared.Configuration;
using Microsoft.Extensions.Configuration;

namespace LalibelaWonders.Modules.Notifications.Infrastructure;

public sealed class NotificationOptions
{
    public DeploymentKind Environment { get; init; }
    public int EmailMaxPerMinute { get; init; } = 10;
    public int EmailMaxPerDay { get; init; } = 300;

    /// <summary>Outside production, every email goes here instead of its real recipient.</summary>
    public string? DevelopmentRecipient { get; init; }
    public int MaxAttempts { get; init; } = 6;
    public TimeSpan GiveUpAfter { get; init; } = TimeSpan.FromHours(24);
    public TimeSpan ThrottlePause { get; init; } = TimeSpan.FromMinutes(15);
    public string WebPublicUrl { get; init; } = "http://localhost:7203";
    public string FooterAddress { get; init; } = "Lalibela Wonders Tours · Lalibela, Amhara, Ethiopia";
    public string? PushPublicKey { get; init; }

    public static NotificationOptions From(IConfiguration configuration) => new()
    {
        Environment = AppEnvironment.From(configuration),
        EmailMaxPerMinute = Math.Max(1, configuration.GetValue("Email:MaxPerMinute", 10)),
        EmailMaxPerDay = Math.Max(0, configuration.GetValue("Email:MaxPerDay", 300)),
        DevelopmentRecipient = string.IsNullOrWhiteSpace(configuration["Email:DevelopmentRecipient"]) ? null : configuration["Email:DevelopmentRecipient"]!.Trim(),
        WebPublicUrl = (configuration["Web:PublicUrl"] ?? "http://localhost:7203").TrimEnd('/'),
        FooterAddress = configuration["Email:FooterAddress"] ?? "Lalibela Wonders Tours · Lalibela, Amhara, Ethiopia",
        PushPublicKey = configuration["WebPush:PublicKey"],
    };
}
