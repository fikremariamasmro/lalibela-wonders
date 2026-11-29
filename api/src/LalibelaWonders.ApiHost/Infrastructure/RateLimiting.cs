using System.Threading.RateLimiting;
using LalibelaWonders.Shared.Contracts;

namespace LalibelaWonders.ApiHost.Infrastructure;

/// <summary>Named per-IP limits that endpoints opt into with <c>RequireRateLimiting</c>.</summary>
public static class RateLimiting
{
    /// <summary>Public forms: enquiry, trip request, newsletter, checkout.</summary>
    public const string PublicWrite = "public-write";

    /// <summary>Sign-in, password reset and 2FA attempts.</summary>
    public const string SignIn = "sign-in";

    public static IServiceCollection AddApiRateLimiting(this IServiceCollection services, IConfiguration configuration)
    {
        var publicPerMinute = configuration.GetValue("RateLimits:PublicWritePerMinute", 10);
        var signInPerMinute = configuration.GetValue("RateLimits:SignInPerMinute", 10);
        return services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.OnRejected = async (context, ct) =>
                await context.HttpContext.Response.WriteAsJsonAsync(ApiEnvelope.Fail("Too many requests. Please wait a minute and try again.", ErrorCodes.RateLimited), ct);
            options.AddPolicy(PublicWrite, http => PerIp(http, publicPerMinute));
            options.AddPolicy(SignIn, http => PerIp(http, signInPerMinute));
        });
    }

    private static RateLimitPartition<string> PerIp(HttpContext http, int perMinute) =>
        RateLimitPartition.GetFixedWindowLimiter(http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = perMinute, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 });
}
