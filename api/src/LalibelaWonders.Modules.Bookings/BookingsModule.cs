using LalibelaWonders.Modules.Bookings.Commands;
using LalibelaWonders.Modules.Bookings.Contracts;
using LalibelaWonders.Modules.Bookings.Infrastructure;
using LalibelaWonders.Modules.Bookings.Persistence;
using LalibelaWonders.Modules.Bookings.Queries;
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

namespace LalibelaWonders.Modules.Bookings;

/// <summary>From a traveller's enquiry to a completed trip: quotes, deposit, confirmation, travellers (docs/modules/bookings).</summary>
public sealed class BookingsModule : IModule
{
    public string Code => "bookings";

    public void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddModuleDbContext<BookingsDbContext>();
        services.AddSingleton<IPermissionCatalog, BookingsPermissions>();
        services.AddSingleton<IAuditActionCatalog, BookingsAuditCatalog>();
        services.AddSingleton<INotificationCatalog, BookingEvents>();
        services.AddScoped<BookingStore>();
        services.AddScoped<BookingNotifier>();
        services.AddScoped<BookingViews>();
        services.AddScoped<EnquiryCommandHandlers>();
        services.AddScoped<BookingCommandHandlers>();
        services.AddScoped<BookingQueryHandlers>();
        services.AddScoped<ReviewCommandHandlers>();
        services.AddScoped<ReviewQueryHandlers>();
        services.AddScoped<IOutboxHandler, PaymentRecordedHandler>();
        services.AddScoped<IOutboxHandler, ReviewsRevalidation>();
        services.AddScoped<IRecurringJob, RemindersJob>();
    }

    public void MapEndpoints(IEndpointRouteBuilder app)
    {
        app.MapPost("/api/v1/public/bookings/enquiries", (EnquiryRequest body, HttpContext http, EnquiryCommandHandlers h, CancellationToken ct) => h.SubmitAsync(body, http.Connection.RemoteIpAddress?.ToString(), ct))
            .WithTags("Bookings (public)").AllowAnonymous().RequireRateLimiting(RateLimitPolicies.PublicWrite);

        app.MapGet("/api/v1/public/bookings/reviews", (string? tour, string? locale, int? limit, ReviewQueryHandlers h, CancellationToken ct) => h.PublicListAsync(tour, locale, limit, ct))
            .WithTags("Bookings (public)").AllowAnonymous().RequireRateLimiting(RateLimitPolicies.PublicRead);
        app.MapGet("/api/v1/public/bookings/reviews/link/{token}", (string token, ReviewQueryHandlers h, CancellationToken ct) => h.LinkAsync(token, ct))
            .WithTags("Bookings (public)").AllowAnonymous().RequireRateLimiting(RateLimitPolicies.PublicRead);
        app.MapPost("/api/v1/public/bookings/reviews", (SubmitReviewRequest body, HttpContext http, ReviewCommandHandlers h, CancellationToken ct) => h.SubmitAsync(body, http.Connection.RemoteIpAddress?.ToString(), ct))
            .WithTags("Bookings (public)").AllowAnonymous().RequireRateLimiting(RateLimitPolicies.PublicWrite);

        var g = app.MapGroup("/api/v1/bookings").WithTags("Bookings").RequireAuthorization();
        g.MapGet("/bookings", (string? status, string? search, int? page, int? pageSize, string? sort, DateOnly? from, DateOnly? to, HttpContext http, BookingQueryHandlers h, CancellationToken ct) =>
            h.ListAsync(CallerOf(http), status, search, page, pageSize, sort, from, to, ct));
        g.MapGet("/bookings/summary", (HttpContext http, BookingQueryHandlers h, CancellationToken ct) => h.CountsAsync(CallerOf(http), ct));
        g.MapPost("/bookings", (EnquiryRequest body, HttpContext http, EnquiryCommandHandlers h, CancellationToken ct) => h.AddAsync(CallerOf(http), body, ct));
        g.MapGet("/bookings/{id:guid}", (Guid id, HttpContext http, BookingQueryHandlers h, CancellationToken ct) => h.GetAsync(CallerOf(http), id, ct));
        g.MapPut("/bookings/{id:guid}", (Guid id, UpdateBookingRequest body, HttpContext http, BookingCommandHandlers h, CancellationToken ct) => h.UpdateAsync(CallerOf(http), id, body, ct));
        g.MapGet("/bookings/{id:guid}/quote-draft", (Guid id, Guid? tourId, int? adults, int? children, HttpContext http, BookingQueryHandlers h, CancellationToken ct) =>
            h.QuoteDraftAsync(CallerOf(http), id, tourId, adults, children, ct));
        g.MapPost("/bookings/{id:guid}/quotes", (Guid id, SendQuoteRequest body, HttpContext http, BookingCommandHandlers h, CancellationToken ct) => h.SendQuoteAsync(CallerOf(http), id, body, ct));
        g.MapPost("/bookings/{id:guid}/confirm", (Guid id, VersionRequest body, HttpContext http, BookingCommandHandlers h, CancellationToken ct) => h.ConfirmAsync(CallerOf(http), id, body, ct));
        g.MapPost("/bookings/{id:guid}/cancel", (Guid id, ReasonRequest body, HttpContext http, BookingCommandHandlers h, CancellationToken ct) => h.CancelAsync(CallerOf(http), id, body, ct));
        g.MapPost("/bookings/{id:guid}/decline", (Guid id, ReasonRequest body, HttpContext http, BookingCommandHandlers h, CancellationToken ct) => h.DeclineAsync(CallerOf(http), id, body, ct));
        g.MapPost("/bookings/{id:guid}/complete", (Guid id, VersionRequest body, HttpContext http, BookingCommandHandlers h, CancellationToken ct) => h.CompleteAsync(CallerOf(http), id, body, ct));
        g.MapGet("/reviews", (string? status, string? search, int? page, int? pageSize, HttpContext http, ReviewQueryHandlers h, CancellationToken ct) =>
            h.ListAsync(CallerOf(http), status, search, page, pageSize, ct));
        g.MapPost("/reviews", (AddReviewRequest body, HttpContext http, ReviewCommandHandlers h, CancellationToken ct) => h.AddAsync(CallerOf(http), body, ct));
        g.MapPut("/reviews/{id:guid}", (Guid id, ModerateReviewRequest body, HttpContext http, ReviewCommandHandlers h, CancellationToken ct) => h.ModerateAsync(CallerOf(http), id, body, ct));
        g.MapPut("/bookings/{id:guid}/travellers", (Guid id, TravellersRequest body, HttpContext http, BookingCommandHandlers h, CancellationToken ct) => h.SaveTravellersAsync(CallerOf(http), id, body, ct));
    }

    private static Caller CallerOf(HttpContext http) => Caller.From(http.User) ?? throw new InvalidOperationException("No signed-in caller on an authorized route.");
}
