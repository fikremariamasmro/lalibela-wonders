using Microsoft.Extensions.Configuration;

namespace LalibelaWonders.Modules.Identity.Infrastructure;

/// <summary>Identity's settings (docs/modules/identity/domain-model.md#business-rules), read once at startup.</summary>
public sealed class IdentityOptions
{
    public string SigningKey { get; init; } = "";
    public TimeSpan AccessTokenLifetime { get; init; } = TimeSpan.FromMinutes(15);
    public TimeSpan RefreshIdleLifetime { get; init; } = TimeSpan.FromHours(12);
    public TimeSpan SessionMaxLifetime { get; init; } = TimeSpan.FromDays(7);
    public int LockoutThreshold { get; init; } = 5;
    public TimeSpan LockoutDuration { get; init; } = TimeSpan.FromMinutes(15);
    public TimeSpan InvitationLifetime { get; init; } = TimeSpan.FromHours(72);
    public TimeSpan PasswordResetLifetime { get; init; } = TimeSpan.FromMinutes(30);
    public TimeSpan ChallengeLifetime { get; init; } = TimeSpan.FromMinutes(5);
    public TimeSpan NewDeviceWindow { get; init; } = TimeSpan.FromDays(30);

    /// <summary>A rotated refresh token presented again this soon is a parallel request from the same device, not a copy.</summary>
    public TimeSpan RefreshReuseGrace { get; init; } = TimeSpan.FromSeconds(30);
    public string AdminPublicUrl { get; init; } = "http://localhost:7206";
    public string? BootstrapEmail { get; init; }
    public string? BootstrapPassword { get; init; }
    public string BootstrapFullName { get; init; } = "Administrator";

    public static IdentityOptions From(IConfiguration configuration) => new()
    {
        SigningKey = configuration["Jwt:SigningKey"] ?? "",
        AccessTokenLifetime = TimeSpan.FromMinutes(configuration.GetValue("Jwt:AccessTokenMinutes", 15)),
        RefreshIdleLifetime = TimeSpan.FromHours(configuration.GetValue("Jwt:RefreshIdleHours", 12)),
        SessionMaxLifetime = TimeSpan.FromDays(configuration.GetValue("Jwt:SessionMaxDays", 7)),
        LockoutThreshold = configuration.GetValue("Identity:LockoutThreshold", 5),
        LockoutDuration = TimeSpan.FromMinutes(configuration.GetValue("Identity:LockoutMinutes", 15)),
        AdminPublicUrl = (configuration["Admin:PublicUrl"] ?? "http://localhost:7206").TrimEnd('/'),
        BootstrapEmail = configuration["Bootstrap:Admin:Email"],
        BootstrapPassword = configuration["Bootstrap:Admin:Password"],
        BootstrapFullName = configuration["Bootstrap:Admin:FullName"] ?? "Administrator",
    };
}
