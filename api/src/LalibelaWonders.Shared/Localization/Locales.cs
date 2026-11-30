namespace LalibelaWonders.Shared.Localization;

/// <summary>The languages content is written in (ADR 0005). English is the one others fall back to.</summary>
public static class Locales
{
    public const string Default = "en";

    /// <summary>At launch. Amharic and Italian join in Phase 3.</summary>
    public static readonly IReadOnlyList<string> Launch = ["en", "de", "fr"];

    public static bool IsLaunch(string? locale) => locale is not null && Launch.Contains(locale, StringComparer.Ordinal);
}
