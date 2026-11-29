namespace LalibelaWonders.ApiHost.Infrastructure;

/// <summary>Response headers for a JSON API: nothing may be framed, sniffed, run as a page, cached
/// by default, or listed by a search engine. The development API reference keeps browser defaults
/// so its own scripts load.</summary>
public sealed class SecurityHeaders(RequestDelegate next, IHostEnvironment environment)
{
    public const string ContentSecurityPolicy = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
    public const string RobotsTag = "noindex, nofollow, noarchive";
    public const string RobotsTxt = "User-agent: *\nDisallow: /\n";

    public Task InvokeAsync(HttpContext context)
    {
        context.Response.OnStarting(() =>
        {
            var headers = context.Response.Headers;
            headers.XContentTypeOptions = "nosniff";
            headers.XFrameOptions = "DENY";
            headers["Referrer-Policy"] = "no-referrer";
            headers["Cross-Origin-Opener-Policy"] = "same-origin";
            headers["Cross-Origin-Resource-Policy"] = "same-origin";
            headers["X-Robots-Tag"] = RobotsTag;
            if (!IsApiReference(context.Request.Path)) headers.ContentSecurityPolicy = ContentSecurityPolicy;
            if (string.IsNullOrEmpty(headers.CacheControl)) headers.CacheControl = "no-store";
            return Task.CompletedTask;
        });
        return next(context);
    }

    private bool IsApiReference(PathString path) =>
        environment.IsDevelopment() && (path.StartsWithSegments("/openapi") || path.StartsWithSegments("/scalar"));
}
