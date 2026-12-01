using LalibelaWonders.Modules.Catalog.Commands;
using LalibelaWonders.Modules.Catalog.Contracts;
using LalibelaWonders.Modules.Catalog.Infrastructure;
using LalibelaWonders.Modules.Catalog.Persistence;
using LalibelaWonders.Modules.Catalog.Queries;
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

namespace LalibelaWonders.Modules.Catalog;

/// <summary>Destinations, tours, prices, departures and festivals (docs/modules/catalog).</summary>
public sealed class CatalogModule : IModule
{
    public string Code => "catalog";

    public void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddModuleDbContext<CatalogDbContext>();
        services.AddSingleton<IPermissionCatalog, CatalogPermissions>();
        services.AddSingleton<IAuditActionCatalog, CatalogAuditCatalog>();
        services.AddScoped<CatalogStore>();
        services.AddScoped<PublishChecks>();
        services.AddScoped<CatalogViews>();
        services.AddScoped<RecordSaver>();
        services.AddScoped<PublicCatalog>();
        services.AddScoped<RecordCommandHandlers>();
        services.AddScoped<TourCommandHandlers>();
        services.AddScoped<PlaceCommandHandlers>();
        services.AddScoped<DepartureCommandHandlers>();
        services.AddScoped<CatalogQueryHandlers>();
        services.AddScoped<PublicCatalogQueryHandlers>();
        services.AddScoped<IOutboxHandler, CatalogRevalidation>();
        services.AddScoped<LalibelaWonders.Shared.Catalog.ICatalogLookup, CatalogLookup>();
    }

    public void MapEndpoints(IEndpointRouteBuilder app)
    {
        var staff = app.MapGroup("/api/v1/catalog").WithTags("Catalog").RequireAuthorization();
        foreach (var type in CatalogTypes.All)
        {
            var plural = "/" + CatalogTypes.Plural(type);
            staff.MapGet(plural, (string? status, string? search, HttpContext http, CatalogQueryHandlers h, CancellationToken ct) => h.ListAsync(CallerOf(http), type, status, search, ct));
            staff.MapPost(plural, (CreateRecordRequest body, HttpContext http, RecordCommandHandlers h, CancellationToken ct) => h.CreateAsync(CallerOf(http), type, body, ct));
            staff.MapGet(plural + "/{id:guid}", (Guid id, HttpContext http, CatalogQueryHandlers h, CancellationToken ct) => h.GetAsync(CallerOf(http), type, id, ct));
            staff.MapGet(plural + "/{id:guid}/preview/{locale}", (Guid id, string locale, HttpContext http, CatalogQueryHandlers h, CancellationToken ct) => h.PreviewAsync(CallerOf(http), type, id, locale, ct));
            staff.MapPut(plural + "/{id:guid}/translations/{locale}", (Guid id, string locale, TranslationRequest body, HttpContext http, RecordCommandHandlers h, CancellationToken ct) =>
                h.SaveTranslationAsync(CallerOf(http), type, id, locale, body, ct));
            staff.MapPost(plural + "/{id:guid}/publish", (Guid id, HttpContext http, RecordCommandHandlers h, CancellationToken ct) => h.PublishAsync(CallerOf(http), type, id, ct));
            staff.MapPost(plural + "/{id:guid}/unpublish", (Guid id, HttpContext http, RecordCommandHandlers h, CancellationToken ct) => h.UnpublishAsync(CallerOf(http), type, id, ct));
            staff.MapPost(plural + "/{id:guid}/archive", (Guid id, HttpContext http, RecordCommandHandlers h, CancellationToken ct) => h.ArchiveAsync(CallerOf(http), type, id, ct));
            staff.MapPost(plural + "/{id:guid}/restore", (Guid id, HttpContext http, RecordCommandHandlers h, CancellationToken ct) => h.RestoreAsync(CallerOf(http), type, id, ct));
        }
        staff.MapPut("/tours/{id:guid}", (Guid id, TourStructureRequest body, HttpContext http, TourCommandHandlers h, CancellationToken ct) => h.SaveStructureAsync(CallerOf(http), id, body, ct));
        staff.MapPut("/tours/{id:guid}/prices", (Guid id, PricesRequest body, HttpContext http, TourCommandHandlers h, CancellationToken ct) => h.SavePricesAsync(CallerOf(http), id, body, ct));
        staff.MapPost("/tours/{id:guid}/departures", (Guid id, CreateDepartureRequest body, HttpContext http, DepartureCommandHandlers h, CancellationToken ct) => h.CreateAsync(CallerOf(http), id, body, ct));
        staff.MapGet("/departures", (Guid? tourId, DateOnly? from, DateOnly? to, string? status, HttpContext http, CatalogQueryHandlers h, CancellationToken ct) =>
            h.DeparturesAsync(CallerOf(http), tourId, from, to, status, ct));
        staff.MapPut("/departures/{id:guid}", (Guid id, UpdateDepartureRequest body, HttpContext http, DepartureCommandHandlers h, CancellationToken ct) => h.UpdateAsync(CallerOf(http), id, body, ct));
        staff.MapPut("/destinations/{id:guid}", (Guid id, DestinationStructureRequest body, HttpContext http, PlaceCommandHandlers h, CancellationToken ct) => h.SaveDestinationAsync(CallerOf(http), id, body, ct));
        staff.MapPut("/festivals/{id:guid}", (Guid id, FestivalStructureRequest body, HttpContext http, PlaceCommandHandlers h, CancellationToken ct) => h.SaveFestivalAsync(CallerOf(http), id, body, ct));
        staff.MapGet("/festivals/{id:guid}/dates", (Guid id, HttpContext http, CatalogQueryHandlers h, CancellationToken ct) => h.FestivalDatesAsync(CallerOf(http), id, ct));
        staff.MapPut("/festivals/{id:guid}/dates/{year:int}", (Guid id, int year, FestivalDateOverrideRequest body, HttpContext http, PlaceCommandHandlers h, CancellationToken ct) =>
            h.SetDateOverrideAsync(CallerOf(http), id, year, body, ct));
        staff.MapDelete("/festivals/{id:guid}/dates/{year:int}", (Guid id, int year, HttpContext http, PlaceCommandHandlers h, CancellationToken ct) => h.RemoveDateOverrideAsync(CallerOf(http), id, year, ct));
        staff.MapGet("/slugs/suggest", (string? type, string? locale, string? text, Guid? id, HttpContext http, CatalogQueryHandlers h, CancellationToken ct) =>
            h.SuggestSlugAsync(CallerOf(http), type, locale, text, id, ct));

        // Anonymous, read-only, cached briefly: the Next.js cache in front is refreshed by revalidation.
        var site = app.MapGroup("/api/v1/public/catalog").WithTags("Catalog (public)").AllowAnonymous().RequireRateLimiting(RateLimitPolicies.PublicRead)
            .AddEndpointFilter(async (context, next) =>
            {
                var result = await next(context);
                context.HttpContext.Response.Headers.CacheControl = "public, max-age=60";
                return result;
            });
        site.MapGet("/tours", (string? locale, string? destination, string? theme, string? festival, string? days, int? maxPrice, int? month, PublicCatalogQueryHandlers h, CancellationToken ct) =>
            h.ToursAsync(locale, destination, theme, festival, days, maxPrice, month, ct));
        site.MapGet("/tours/{slug}", (string slug, string? locale, PublicCatalogQueryHandlers h, CancellationToken ct) => h.TourAsync(slug, locale, ct));
        site.MapGet("/destinations", (string? locale, PublicCatalogQueryHandlers h, CancellationToken ct) => h.DestinationsAsync(locale, ct));
        site.MapGet("/destinations/{slug}", (string slug, string? locale, PublicCatalogQueryHandlers h, CancellationToken ct) => h.DestinationAsync(slug, locale, ct));
        site.MapGet("/festivals", (string? locale, PublicCatalogQueryHandlers h, CancellationToken ct) => h.FestivalsAsync(locale, ct));
        site.MapGet("/festivals/{slug}", (string slug, string? locale, PublicCatalogQueryHandlers h, CancellationToken ct) => h.FestivalAsync(slug, locale, ct));
        site.MapGet("/departures", (string? locale, DateOnly? from, DateOnly? to, PublicCatalogQueryHandlers h, CancellationToken ct) => h.DeparturesAsync(locale, from, to, ct));
        site.MapGet("/sitemap", (string? locale, PublicCatalogQueryHandlers h, CancellationToken ct) => h.SitemapAsync(locale, ct));
    }

    private static Caller CallerOf(HttpContext http) => Caller.From(http.User) ?? throw new InvalidOperationException("No signed-in caller on an authorized route.");
}
