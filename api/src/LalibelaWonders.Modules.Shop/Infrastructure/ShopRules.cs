using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace LalibelaWonders.Modules.Shop.Infrastructure;

internal static partial class ShopRules
{
    public const int MaxSlug = 80;
    public static readonly IReadOnlySet<string> ReservedSlugs = new HashSet<string>(StringComparer.Ordinal)
        { "products", "categories", "artisans", "cart", "checkout", "order", "orders", "api", "search", "new", "sitemap", "feed", "health" };

    public static string? Blank(string? v) => string.IsNullOrWhiteSpace(v) ? null : v.Trim();

    public static string? SlugProblem(string? slug)
    {
        if (string.IsNullOrEmpty(slug)) return "The address is missing.";
        if (slug.Length > MaxSlug) return $"Addresses are at most {MaxSlug} characters.";
        if (!SlugFormat().IsMatch(slug)) return "Addresses use only a-z, 0-9 and single hyphens, and start and end with a letter or digit.";
        if (ReservedSlugs.Contains(slug)) return $"\"{slug}\" is used by the site itself. Choose another address.";
        return null;
    }

    /// <summary>A slug from a title: accents folded (é→e, ä→ae, ß→ss), other characters dropped, words joined by hyphens.</summary>
    public static string SlugFrom(string? text)
    {
        var folded = new StringBuilder();
        foreach (var c in (text ?? "").Trim().ToLowerInvariant())
            folded.Append(c switch { 'ä' => "ae", 'ö' => "oe", 'ü' => "ue", 'ß' => "ss", 'æ' => "ae", 'œ' => "oe", 'ø' => "o", 'å' => "a", _ => c.ToString() });
        var slug = new StringBuilder();
        var hyphen = false;
        foreach (var c in folded.ToString().Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark) continue;
            if (c is >= 'a' and <= 'z' or >= '0' and <= '9')
            {
                if (hyphen && slug.Length > 0) slug.Append('-');
                slug.Append(c);
                hyphen = false;
            }
            else hyphen = true;
        }
        var result = slug.ToString();
        if (result.Length > MaxSlug - 4) result = result[..(MaxSlug - 4)].TrimEnd('-');
        return result.Length == 0 ? "item" : result;
    }

    public static bool Email(string? v) => v is { Length: <= 254 } && EmailFormat().IsMatch(v);
    public static bool Phone(string? v) => v is null || (v.Length <= 20 && PhoneFormat().IsMatch(v));
    public static bool Country(string? v) => v is { Length: 2 } && v.All(char.IsAsciiLetterUpper);
    public static bool Code(string? v) => v is { Length: >= 2 and <= 20 } && CodeFormat().IsMatch(v);

    [GeneratedRegex("^[a-z0-9]+(-[a-z0-9]+)*$")] private static partial Regex SlugFormat();
    [GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$")] private static partial Regex EmailFormat();
    [GeneratedRegex(@"^\+?[0-9 ]{6,20}$")] private static partial Regex PhoneFormat();
    [GeneratedRegex("^[A-Z0-9][A-Z0-9-]*$")] private static partial Regex CodeFormat();
}

/// <summary>The secret in an order's tracking link: 32 random bytes, URL-safe. Only its SHA-256 is stored.</summary>
internal static class OrderTokens
{
    public static (string Token, string Hash) New()
    {
        var token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)).TrimEnd('=').Replace('+', '-').Replace('/', '_');
        return (token, Hash(token));
    }

    public static string Hash(string token) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
    public static bool LooksValid(string? token) => token is { Length: 43 } && token.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_');
}
