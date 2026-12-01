using LalibelaWonders.Modules.Content.Commands;
using LalibelaWonders.Modules.Content.Contracts;
using LalibelaWonders.Modules.Content.Infrastructure;
using LalibelaWonders.Modules.Content.Persistence;
using LalibelaWonders.Modules.Content.Queries;
using LalibelaWonders.Shared;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Http;
using LalibelaWonders.Shared.Outbox;
using LalibelaWonders.Shared.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace LalibelaWonders.Modules.Content;

/// <summary>The three sites' pages, guide pages, settings and redirects (docs/modules/content).</summary>
public sealed class ContentModule : IModule
{
    public string Code => "content";

    public void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddModuleDbContext<ContentDbContext>();
        services.AddSingleton<IPermissionCatalog, ContentPermissions>();
        services.AddSingleton<IAuditActionCatalog, ContentAuditCatalog>();
        services.AddScoped<ContentStore>();
        services.AddScoped<ContentViews>();
        services.AddScoped<PublicContent>();
        services.AddScoped<PageCommandHandlers>();
        services.AddScoped<SiteCommandHandlers>();
        services.AddScoped<ContentQueryHandlers>();
        services.AddScoped<PublicContentQueryHandlers>();
        services.AddScoped<IOutboxHandler, ContentRevalidation>();
    }

    public void MapEndpoints(IEndpointRouteBuilder app)
    {
        var staff = app.MapGroup("/api/v1/content").WithTags("Content").RequireAuthorization();
        staff.MapGet("/pages", (string? site, string? kind, string? status, string? search, HttpContext http, ContentQueryHandlers h, CancellationToken ct) =>
            h.PagesAsync(CallerOf(http), site, kind, status, search, ct));
        staff.MapPost("/pages", (CreatePageRequest body, HttpContext http, PageCommandHandlers h, CancellationToken ct) => h.CreateAsync(CallerOf(http), body, ct));
        staff.MapGet("/pages/{id:guid}", (Guid id, HttpContext http, ContentQueryHandlers h, CancellationToken ct) => h.PageAsync(CallerOf(http), id, ct));
        staff.MapPut("/pages/{id:guid}", (Guid id, PageStructureRequest body, HttpContext http, PageCommandHandlers h, CancellationToken ct) => h.SaveStructureAsync(CallerOf(http), id, body, ct));
        staff.MapPut("/pages/{id:guid}/translations/{locale}", (Guid id, string locale, PageTranslationRequest body, HttpContext http, PageCommandHandlers h, CancellationToken ct) =>
            h.SaveTranslationAsync(CallerOf(http), id, locale, body, ct));
        staff.MapGet("/pages/{id:guid}/preview/{locale}", (Guid id, string locale, HttpContext http, ContentQueryHandlers h, CancellationToken ct) => h.PreviewAsync(CallerOf(http), id, locale, ct));
        staff.MapPost("/pages/{id:guid}/publish", (Guid id, HttpContext http, PageCommandHandlers h, CancellationToken ct) => h.PublishAsync(CallerOf(http), id, ct));
        staff.MapPost("/pages/{id:guid}/unpublish", (Guid id, HttpContext http, PageCommandHandlers h, CancellationToken ct) => h.UnpublishAsync(CallerOf(http), id, ct));
        staff.MapPost("/pages/{id:guid}/archive", (Guid id, HttpContext http, PageCommandHandlers h, CancellationToken ct) => h.ArchiveAsync(CallerOf(http), id, ct));
        staff.MapPost("/pages/{id:guid}/restore", (Guid id, HttpContext http, PageCommandHandlers h, CancellationToken ct) => h.RestoreAsync(CallerOf(http), id, ct));
        staff.MapGet("/settings/{site}", (string site, HttpContext http, ContentQueryHandlers h, CancellationToken ct) => h.SettingsAsync(CallerOf(http), site, ct));
        staff.MapPut("/settings/{site}", (string site, SettingsRequest body, HttpContext http, SiteCommandHandlers h, CancellationToken ct) => h.SaveSettingsAsync(CallerOf(http), site, body, ct));
        staff.MapGet("/redirects", (string? site, string? search, int? page, int? pageSize, HttpContext http, ContentQueryHandlers h, CancellationToken ct) =>
            h.RedirectsAsync(CallerOf(http), site, search, page, pageSize, ct));
        staff.MapPost("/redirects", (RedirectRequest body, HttpContext http, SiteCommandHandlers h, CancellationToken ct) => h.CreateRedirectAsync(CallerOf(http), body, ct));
        staff.MapPut("/redirects/{id:guid}", (Guid id, RedirectRequest body, HttpContext http, SiteCommandHandlers h, CancellationToken ct) => h.UpdateRedirectAsync(CallerOf(http), id, body, ct));
        staff.MapDelete("/redirects/{id:guid}", (Guid id, HttpContext http, SiteCommandHandlers h, CancellationToken ct) => h.DeleteRedirectAsync(CallerOf(http), id, ct));

        // Anonymous, read-only, cached briefly: the Next.js cache in front is refreshed by revalidation.
        var site = app.MapGroup("/api/v1/public/content").WithTags("Content (public)").AllowAnonymous().RequireRateLimiting(RateLimitPolicies.PublicRead)
            .AddEndpointFilter(async (context, next) =>
            {
                var result = await next(context);
                context.HttpContext.Response.Headers.CacheControl = "public, max-age=60";
                return result;
            });
        site.MapGet("/pages", (string? site, string? locale, PublicContentQueryHandlers h, CancellationToken ct) => h.PagesAsync(site, locale, ct));
        site.MapGet("/pages/{slug}", (string slug, string? site, string? locale, PublicContentQueryHandlers h, CancellationToken ct) => h.PageAsync(slug, site, locale, ct));
        site.MapGet("/settings", (string? site, string? locale, PublicContentQueryHandlers h, CancellationToken ct) => h.SettingsAsync(site, locale, ct));
        site.MapGet("/redirects/resolve", (string? site, string? path, PublicContentQueryHandlers h, CancellationToken ct) => h.ResolveAsync(site, path, ct));
    }

    private static Caller CallerOf(HttpContext http) => Caller.From(http.User) ?? throw new InvalidOperationException("No signed-in caller on an authorized route.");
}
