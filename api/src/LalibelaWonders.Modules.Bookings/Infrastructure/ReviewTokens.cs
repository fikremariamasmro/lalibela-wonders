using System.Security.Cryptography;
using System.Text;

namespace LalibelaWonders.Modules.Bookings.Infrastructure;

/// <summary>The secret in a review link: 32 random bytes, URL-safe. Only its SHA-256 is stored.</summary>
internal static class ReviewTokens
{
    public static readonly TimeSpan Lifetime = TimeSpan.FromDays(90);

    public static (string Token, string Hash) New()
    {
        var token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)).TrimEnd('=').Replace('+', '-').Replace('/', '_');
        return (token, Hash(token));
    }

    public static string Hash(string token) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

    /// <summary>A token looks like one we made: 43 URL-safe characters. Anything else isn't looked up.</summary>
    public static bool LooksValid(string? token) => token is { Length: 43 } && token.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_');
}

/// <summary>The name a review shows unless the traveller writes another.</summary>
internal static class ReviewNames
{
    /// <summary>"Anna Schmidt" → "Anna S."</summary>
    public static string Short(string name)
    {
        var parts = name.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        return parts.Length < 2 ? name.Trim() : $"{parts[0]} {char.ToUpperInvariant(parts[^1][0])}.";
    }
}
