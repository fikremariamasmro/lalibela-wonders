using System.Data.Common;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;

namespace LalibelaWonders.Shared.Configuration;

/// <summary>Outside Development a host refuses to start on a missing secret, a placeholder, or a
/// value published in this repository's example files, so a deployment that forgot a variable
/// fails loudly instead of running with known keys. Problems name the setting, never its value.</summary>
public static class StartupSecrets
{
    private static readonly string[] PlaceholderMarkers =
        ["replace-with", "replace_with", "changeme", "change-me", "dev_only", "dev-only", "development-only", "placeholder", "example", "your-"];

    /// <summary>Values that appear in .env.example and the compose files' defaults.</summary>
    public static readonly string[] PublishedValues = ["lalibela_dev_only", "Lalibela-Dev-2026!", "lalibela_test_only", "lalibela-rustfs-dev-only", "lalibela-revalidate-dev-only-0123456789"];

    /// <summary>The VAPID private key in .env.example: fine on a laptop, refused anywhere else.</summary>
    public const string DevelopmentWebPushPrivateKey = "f95TvfjrC7bOKjneNZQPuSjDDuzT5Nv97mx4DMHxHi0";

    public static void EnsureConfigured(IConfiguration configuration, IHostEnvironment environment, bool issuesTokens, bool revalidatesPages = false)
    {
        if (environment.IsDevelopment()) return;
        var problems = Problems(configuration, issuesTokens, revalidatesPages);
        if (problems.Count > 0)
            throw new InvalidOperationException($"{environment.ApplicationName} can't start in {environment.EnvironmentName}: {string.Join(" ", problems)}");
    }

    /// <param name="revalidatesPages">The worker: it tells the public apps about changed pages (docs/standards/revalidation.md).</param>
    public static IReadOnlyList<string> Problems(IConfiguration configuration, bool issuesTokens, bool revalidatesPages = false)
    {
        var problems = new List<string>();

        var connectionString = configuration.GetConnectionString("Postgres");
        if (string.IsNullOrWhiteSpace(connectionString)) problems.Add("ConnectionStrings:Postgres is missing.");
        else
        {
            var builder = new DbConnectionStringBuilder { ConnectionString = connectionString };
            var password = builder.TryGetValue("Password", out var value) ? value?.ToString() : null;
            Check(problems, "The ConnectionStrings:Postgres password", password, minLength: 16);
        }

        if (issuesTokens) Check(problems, "Jwt:SigningKey", configuration["Jwt:SigningKey"], minLength: 32);

        var keyPath = configuration["DataProtection:KeyPath"];
        if (string.IsNullOrWhiteSpace(keyPath) || keyPath.StartsWith("/tmp", StringComparison.Ordinal))
            problems.Add("DataProtection:KeyPath must point at persistent storage shared by the API and worker.");

        if (configuration["Bootstrap:Admin:Password"] is { Length: > 0 } adminPassword)
            Check(problems, "Bootstrap:Admin:Password", adminPassword, minLength: 12);

        if (configuration["WebPush:PrivateKey"] is { Length: > 0 } pushKey && pushKey.Trim() == DevelopmentWebPushPrivateKey)
            problems.Add("WebPush:PrivateKey is the published development key; generate one with scripts/generate-vapid-keys.mjs.");

        if (configuration["Email:Smtp:Password"] is { Length: > 0 } smtpPassword)
            Check(problems, "Email:Smtp:Password", smtpPassword, minLength: 1);

        // Pictures live on the server's disk (a volume shared by the API and the worker) and are served on the files host.
        var storageRoot = configuration["Storage:Root"];
        if (string.IsNullOrWhiteSpace(storageRoot) || storageRoot.StartsWith("/tmp", StringComparison.Ordinal))
            problems.Add("Storage:Root must point at persistent storage shared by the API and worker.");
        if (!(configuration["Storage:PublicBaseUrl"] ?? "").StartsWith("https://", StringComparison.Ordinal))
            problems.Add("Storage:PublicBaseUrl must be the https address of the files host.");

        // Two-factor: off is for a developer's machine only, and optional isn't for production (docs/modules/identity).
        var twoFactor = configuration["Identity:TwoFactor"]?.Trim().ToLowerInvariant();
        if (twoFactor == "off") problems.Add("Identity:TwoFactor=off is for local development only; use optional (test) or required.");
        if (twoFactor == "optional" && AppEnvironment.From(configuration) == DeploymentKind.Production)
            problems.Add("Identity:TwoFactor=optional is for the test environment; production requires two-factor.");

        if (revalidatesPages)
        {
            Check(problems, "Revalidation:Secret", configuration["Revalidation:Secret"], minLength: 32);
            if (!(configuration.GetSection("Revalidation:Targets").Get<string[]>() ?? []).Any(t => !string.IsNullOrWhiteSpace(t)))
                problems.Add("Revalidation:Targets needs the public apps' internal addresses (web, shop, media).");
        }

        if (string.Equals(configuration["SeedMode"], "Demo", StringComparison.OrdinalIgnoreCase) &&
            AppEnvironment.From(configuration) == DeploymentKind.Production)
            problems.Add("SeedMode=Demo seeds accounts whose passwords are published; production uses System.");

        return problems;
    }

    private static void Check(List<string> problems, string name, string? value, int minLength)
    {
        if (string.IsNullOrWhiteSpace(value)) problems.Add($"{name} is missing.");
        else if (PublishedValues.Contains(value, StringComparer.Ordinal) || PlaceholderMarkers.Any(m => value.Contains(m, StringComparison.OrdinalIgnoreCase)))
            problems.Add($"{name} is a placeholder or a published development value.");
        else if (value.Length < minLength) problems.Add($"{name} must be at least {minLength} characters.");
    }
}
