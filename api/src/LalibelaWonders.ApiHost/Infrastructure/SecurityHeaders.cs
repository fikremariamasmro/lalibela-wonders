using LalibelaWonders.Shared.Configuration;
using LalibelaWonders.Storage.Files;

namespace LalibelaWonders.ApiHost.Infrastructure;

/// <summary>Response headers for a JSON API: nothing may be framed, sniffed, run as a page, cached
/// by default, or listed by a search engine. The development API reference keeps browser defaults
/// so its own scripts load.</summary>
public sealed class SecurityHeaders(RequestDelegate next, IHostEnvironment environment, IConfiguration configuration)
{
    public const string ContentSecurityPolicy = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
    public const string RobotsTag = "noindex, nofollow, noarchive";
    public const string RobotsTxt = "User-agent: *\nDisallow: /\n";
    /// <summary>Production's files host: search engines may index the pictures (Google Images), nothing else.</summary>
    public const string FilesRobotsTxt = "User-agent: *\nAllow: /v/\nDisallow: /\n";

    private readonly bool production = AppEnvironment.From(configuration) == DeploymentKind.Production;

    public Task InvokeAsync(HttpContext context)
    {
        context.Response.OnStarting(() =>
        {
            var headers = context.Response.Headers;
            headers.XContentTypeOptions = "nosniff";
            headers.XFrameOptions = "DENY";
            headers["Referrer-Policy"] = "no-referrer";
            headers["Cross-Origin-Opener-Policy"] = "same-origin";
            // Pictures on the files host are shown by the other sites, and production's are for image search.
            var files = context.Items.ContainsKey(FilesOrigin.ItemKey);
            headers["Cross-Origin-Resource-Policy"] = files ? "cross-origin" : "same-origin";
            if (!(files && production)) headers["X-Robots-Tag"] = RobotsTag;
            if (!IsApiReference(context.Request.Path)) headers.ContentSecurityPolicy = ContentSecurityPolicy;
            if (string.IsNullOrEmpty(headers.CacheControl)) headers.CacheControl = "no-store";
            return Task.CompletedTask;
        });
        return next(context);
    }

    private bool IsApiReference(PathString path) =>
        environment.IsDevelopment() && (path.StartsWithSegments("/openapi") || path.StartsWithSegments("/scalar"));
}
