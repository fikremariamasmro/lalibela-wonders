using LalibelaWonders.Modules.Shop.Commands;
using LalibelaWonders.Modules.Shop.Contracts;
using LalibelaWonders.Modules.Shop.Infrastructure;
using LalibelaWonders.Modules.Shop.Persistence;
using LalibelaWonders.Modules.Shop.Queries;
using LalibelaWonders.Shared;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Hosting;
using LalibelaWonders.Shared.Http;
using LalibelaWonders.Shared.Notifications;
using LalibelaWonders.Shared.Outbox;
using LalibelaWonders.Shared.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace LalibelaWonders.Modules.Shop;

/// <summary>The online shop: catalogue with stock, checkout, orders to delivery (docs/modules/shop).</summary>
public sealed class ShopModule : IModule
{
    public string Code => "shop";

    public void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddModuleDbContext<ShopDbContext>();
        services.AddSingleton<IPermissionCatalog, ShopPermissions>();
        services.AddSingleton<IAuditActionCatalog, ShopAuditCatalog>();
        services.AddSingleton<INotificationCatalog, ShopEvents>();
        services.AddScoped<ShopStore>();
        services.AddScoped<StockOps>();
        services.AddScoped<Shipping>();
        services.AddScoped<ShopNotifier>();
        services.AddScoped<ShopViews>();
        services.AddScoped<OrderSettlement>();
        services.AddScoped<CatalogCommandHandlers>();
        services.AddScoped<ShippingCommandHandlers>();
        services.AddScoped<CheckoutCommandHandlers>();
        services.AddScoped<OrderCommandHandlers>();
        services.AddScoped<ShopQueryHandlers>();
        services.AddScoped<OrderQueryHandlers>();
        services.AddScoped<PublicShopQueryHandlers>();
        services.AddScoped<IOutboxHandler, PaymentRecordedHandler>();
        services.AddScoped<IOutboxHandler, ShopRevalidation>();
        services.AddScoped<IRecurringJob, ReservationsJob>();
    }

    public void MapEndpoints(IEndpointRouteBuilder app)
    {
        var pub = app.MapGroup("/api/v1/public/shop").WithTags("Shop (public)").AllowAnonymous();
        pub.MapGet("/categories", (string? locale, PublicShopQueryHandlers h, CancellationToken ct) => h.CategoriesAsync(locale, ct)).RequireRateLimiting(RateLimitPolicies.PublicRead);
        pub.MapGet("/products", (string? locale, string? category, string? artisan, int? maxPrice, string? sort, PublicShopQueryHandlers h, CancellationToken ct) =>
            h.ProductsAsync(locale, category, artisan, maxPrice, sort, ct)).RequireRateLimiting(RateLimitPolicies.PublicRead);
        pub.MapGet("/products/{slug}", (string slug, string? locale, PublicShopQueryHandlers h, CancellationToken ct) => h.ProductAsync(slug, locale, ct)).RequireRateLimiting(RateLimitPolicies.PublicRead);
        pub.MapGet("/artisans", (string? locale, PublicShopQueryHandlers h, CancellationToken ct) => h.ArtisansAsync(locale, ct)).RequireRateLimiting(RateLimitPolicies.PublicRead);
        pub.MapPost("/shipping/quote", (QuoteRequest body, PublicShopQueryHandlers h, CancellationToken ct) => h.QuoteAsync(body, ct)).RequireRateLimiting(RateLimitPolicies.PublicRead);
        pub.MapPost("/orders", (CheckoutRequest body, HttpContext http, CheckoutCommandHandlers h, CancellationToken ct) =>
            h.PlaceAsync(body, http.Connection.RemoteIpAddress?.ToString(), ct)).RequireRateLimiting(RateLimitPolicies.PublicWrite);
        pub.MapGet("/orders/track/{token}", (string token, string? locale, PublicShopQueryHandlers h, CancellationToken ct) => h.TrackAsync(token, locale, ct)).RequireRateLimiting(RateLimitPolicies.PublicRead);

        var g = app.MapGroup("/api/v1/shop").WithTags("Shop").RequireAuthorization();
        g.MapGet("/categories", (HttpContext http, ShopQueryHandlers h, CancellationToken ct) => h.CategoriesAsync(CallerOf(http), ct));
        g.MapPost("/categories", (SaveCategoryRequest body, HttpContext http, CatalogCommandHandlers h, CancellationToken ct) => h.SaveCategoryAsync(CallerOf(http), null, body, ct));
        g.MapPut("/categories/{id:guid}", (Guid id, SaveCategoryRequest body, HttpContext http, CatalogCommandHandlers h, CancellationToken ct) => h.SaveCategoryAsync(CallerOf(http), id, body, ct));
        g.MapGet("/artisans", (HttpContext http, ShopQueryHandlers h, CancellationToken ct) => h.ArtisansAsync(CallerOf(http), ct));
        g.MapPost("/artisans", (SaveArtisanRequest body, HttpContext http, CatalogCommandHandlers h, CancellationToken ct) => h.SaveArtisanAsync(CallerOf(http), null, body, ct));
        g.MapPut("/artisans/{id:guid}", (Guid id, SaveArtisanRequest body, HttpContext http, CatalogCommandHandlers h, CancellationToken ct) => h.SaveArtisanAsync(CallerOf(http), id, body, ct));
        g.MapGet("/products", (HttpContext http, ShopQueryHandlers h, CancellationToken ct) => h.ProductsAsync(CallerOf(http), ct));
        g.MapPost("/products", (CreateProductRequest body, HttpContext http, CatalogCommandHandlers h, CancellationToken ct) => h.CreateProductAsync(CallerOf(http), body, ct));
        g.MapGet("/products/{id:guid}", (Guid id, HttpContext http, ShopQueryHandlers h, CancellationToken ct) => h.ProductAsync(CallerOf(http), id, ct));
        g.MapPut("/products/{id:guid}", (Guid id, SaveProductRequest body, HttpContext http, CatalogCommandHandlers h, CancellationToken ct) => h.SaveProductAsync(CallerOf(http), id, body, ct));
        g.MapPut("/products/{id:guid}/translations/{locale}", (Guid id, string locale, ProductTranslationRequest body, HttpContext http, CatalogCommandHandlers h, CancellationToken ct) =>
            h.SaveTranslationAsync(CallerOf(http), id, locale, body, ct));
        g.MapPut("/products/{id:guid}/variants", (Guid id, VariantsRequest body, HttpContext http, CatalogCommandHandlers h, CancellationToken ct) => h.SaveVariantsAsync(CallerOf(http), id, body, ct));
        g.MapPost("/products/{id:guid}/{action:regex(^(publish|unpublish|archive)$)}", (Guid id, string action, HttpContext http, CatalogCommandHandlers h, CancellationToken ct) =>
            h.ChangeStatusAsync(CallerOf(http), id, action, ct));
        g.MapGet("/products/{id:guid}/stock", (Guid id, HttpContext http, ShopQueryHandlers h, CancellationToken ct) => h.StockAsync(CallerOf(http), id, ct));
        g.MapPost("/variants/{id:guid}/stock", (Guid id, StockRequest body, HttpContext http, CatalogCommandHandlers h, CancellationToken ct) => h.ChangeStockAsync(CallerOf(http), id, body, ct));
        g.MapGet("/shipping", (HttpContext http, ShopQueryHandlers h, CancellationToken ct) => h.ShippingAsync(CallerOf(http), ct));
        g.MapPut("/shipping", (ShippingRequest body, HttpContext http, ShippingCommandHandlers h, CancellationToken ct) => h.SaveAsync(CallerOf(http), body, ct));
        g.MapGet("/orders", (string? status, string? search, int? page, int? pageSize, DateOnly? from, DateOnly? to, HttpContext http, OrderQueryHandlers h, CancellationToken ct) =>
            h.ListAsync(CallerOf(http), status, search, page, pageSize, from, to, ct));
        g.MapGet("/orders/summary", (HttpContext http, OrderQueryHandlers h, CancellationToken ct) => h.CountsAsync(CallerOf(http), ct));
        g.MapGet("/orders/{id:guid}", (Guid id, HttpContext http, OrderQueryHandlers h, CancellationToken ct) => h.GetAsync(CallerOf(http), id, ct));
        g.MapPost("/orders/{id:guid}/shipping", (Guid id, ConfirmShippingRequest body, HttpContext http, OrderCommandHandlers h, CancellationToken ct) => h.ConfirmShippingAsync(CallerOf(http), id, body, ct));
        g.MapPut("/orders/{id:guid}/checklist", (Guid id, ChecklistRequest body, HttpContext http, OrderCommandHandlers h, CancellationToken ct) => h.ChecklistAsync(CallerOf(http), id, body, ct));
        g.MapPost("/orders/{id:guid}/pack", (Guid id, OrderVersionRequest body, HttpContext http, OrderCommandHandlers h, CancellationToken ct) => h.PackAsync(CallerOf(http), id, body, ct));
        g.MapPost("/orders/{id:guid}/ship", (Guid id, ShipRequest body, HttpContext http, OrderCommandHandlers h, CancellationToken ct) => h.ShipAsync(CallerOf(http), id, body, ct));
        g.MapPost("/orders/{id:guid}/deliver", (Guid id, OrderVersionRequest body, HttpContext http, OrderCommandHandlers h, CancellationToken ct) => h.DeliverAsync(CallerOf(http), id, body, ct));
        g.MapPost("/orders/{id:guid}/cancel", (Guid id, OrderReasonRequest body, HttpContext http, OrderCommandHandlers h, CancellationToken ct) => h.CancelAsync(CallerOf(http), id, body, ct));
    }

    private static Caller CallerOf(HttpContext http) => Caller.From(http.User) ?? throw new InvalidOperationException("No signed-in caller on an authorized route.");
}
