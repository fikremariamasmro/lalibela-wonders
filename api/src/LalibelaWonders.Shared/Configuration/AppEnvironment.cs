using Microsoft.Extensions.Configuration;

namespace LalibelaWonders.Shared.Configuration;

public enum DeploymentKind { Development, Test, Production }

/// <summary>Which deployment this is, from <c>LW_ENVIRONMENT</c> (development, test or production).
/// Anything unrecognised counts as development, so a copy that is missing the setting never
/// passes for production: it keeps its DEV badge, stays out of search results and doesn't email real people.</summary>
public static class AppEnvironment
{
    public const string Key = "LW_ENVIRONMENT";

    public static DeploymentKind From(IConfiguration configuration) => Parse(configuration[Key]);

    public static DeploymentKind Parse(string? value) => value?.Trim().ToLowerInvariant() switch
    {
        "production" => DeploymentKind.Production,
        "test" => DeploymentKind.Test,
        _ => DeploymentKind.Development,
    };
}
