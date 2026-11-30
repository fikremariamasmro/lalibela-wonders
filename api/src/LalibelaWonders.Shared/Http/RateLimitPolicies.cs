namespace LalibelaWonders.Shared.Http;

/// <summary>The API host's named per-IP rate limits, for modules' endpoints to opt into with RequireRateLimiting.</summary>
public static class RateLimitPolicies
{
    /// <summary>Public forms: enquiry, trip request, newsletter, checkout.</summary>
    public const string PublicWrite = "public-write";

    /// <summary>The anonymous read API the public sites render from (Catalog, Content, Shop).</summary>
    public const string PublicRead = "public-read";

    /// <summary>Sign-in, second factor, enrollment, invitation and password reset.</summary>
    public const string SignIn = "sign-in";
}
