using System.Threading.RateLimiting;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Http;

namespace LalibelaWonders.ApiHost.Infrastructure;

/// <summary>The named per-IP limits (<see cref="RateLimitPolicies"/>) endpoints opt into with <c>RequireRateLimiting</c>.</summary>
public static class RateLimiting
{
    public static IServiceCollection AddApiRateLimiting(this IServiceCollection services, IConfiguration configuration)
    {
        var publicPerMinute = configuration.GetValue("RateLimits:PublicWritePerMinute", 10);
        var publicReadPerMinute = configuration.GetValue("RateLimits:PublicReadPerMinute", 300);
        var signInPerMinute = configuration.GetValue("RateLimits:SignInPerMinute", 10);
        return services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.OnRejected = async (context, ct) =>
                await context.HttpContext.Response.WriteAsJsonAsync(ApiEnvelope.Fail("Too many requests. Please wait a minute and try again.", ErrorCodes.RateLimited), ct);
            options.AddPolicy(RateLimitPolicies.PublicWrite, http => PerIp(http, publicPerMinute));
            options.AddPolicy(RateLimitPolicies.PublicRead, http => PerIp(http, publicReadPerMinute));
            options.AddPolicy(RateLimitPolicies.SignIn, http => PerIp(http, signInPerMinute));
        });
    }

    private static RateLimitPartition<string> PerIp(HttpContext http, int perMinute) =>
        RateLimitPartition.GetFixedWindowLimiter(http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = perMinute, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 });
}
