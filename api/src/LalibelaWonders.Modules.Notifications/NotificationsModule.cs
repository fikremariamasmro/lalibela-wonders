using LalibelaWonders.Modules.Notifications.Commands;
using LalibelaWonders.Modules.Notifications.Contracts;
using LalibelaWonders.Modules.Notifications.Infrastructure;
using LalibelaWonders.Modules.Notifications.Persistence;
using LalibelaWonders.Modules.Notifications.Queries;
using LalibelaWonders.Shared;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Hosting;
using LalibelaWonders.Shared.Notifications;
using LalibelaWonders.Shared.Outbox;
using LalibelaWonders.Shared.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace LalibelaWonders.Modules.Notifications;

/// <summary>Email, in-app and Web Push from one event catalogue (docs/modules/notifications).</summary>
public sealed class NotificationsModule : IModule
{
    public string Code => "notifications";

    public void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddSingleton(NotificationOptions.From(configuration));
        services.AddModuleDbContext<NotificationsDbContext>();
        services.AddSingleton<IPermissionCatalog, NotificationsPermissions>();
        services.AddSingleton<IAuditActionCatalog, NotificationsAuditCatalog>();
        services.AddSingleton<INotificationCatalog, OwnEvents>();
        services.AddSingleton<EventCatalog>();
        services.AddSingleton<MessageRenderer>();
        services.AddSingleton<EmailGate>();
        services.AddScoped<IOutboxHandler, RequestHandler>();
        services.AddScoped<IRecurringJob, DeliveryDispatcher>();
        services.AddScoped<InboxCommandHandlers>();
        services.AddScoped<PreferenceCommandHandlers>();
        services.AddScoped<DeliveryCommandHandlers>();
        services.AddScoped<InboxQueryHandlers>();
        services.AddScoped<DeliveryQueryHandlers>();
        services.AddScoped<IStartupTask, ValidateCatalog>();
    }

    public void MapEndpoints(IEndpointRouteBuilder app)
    {
        var root = app.MapGroup("/api/v1/notifications").WithTags("Notifications").RequireAuthorization();
        root.MapGet("/inbox", (string? cursor, int? limit, bool? unread, HttpContext http, InboxQueryHandlers h, CancellationToken ct) => h.ListAsync(CallerOf(http), cursor, limit, unread == true, ct));
        root.MapGet("/inbox/unread-count", (HttpContext http, InboxQueryHandlers h, CancellationToken ct) => h.UnreadCountAsync(CallerOf(http), ct));
        root.MapPost("/inbox/{id:guid}/read", (Guid id, HttpContext http, InboxCommandHandlers h, CancellationToken ct) => h.MarkReadAsync(CallerOf(http), id, ct));
        root.MapPost("/inbox/read-all", (HttpContext http, InboxCommandHandlers h, CancellationToken ct) => h.MarkAllReadAsync(CallerOf(http), ct));
        root.MapGet("/preferences", (HttpContext http, InboxQueryHandlers h, CancellationToken ct) => h.PreferencesAsync(CallerOf(http), ct));
        root.MapPut("/preferences", (SetPreferencesRequest body, HttpContext http, PreferenceCommandHandlers h, CancellationToken ct) => h.SetAsync(CallerOf(http), body, ct));
        root.MapGet("/push-key", (InboxQueryHandlers h) => h.PushKey());
        root.MapGet("/deliveries", (string? status, string? channel, string? @event, string? cursor, int? limit, HttpContext http, DeliveryQueryHandlers h, CancellationToken ct) =>
            h.ListAsync(CallerOf(http), status, channel, @event, cursor, limit, ct));
        root.MapPost("/deliveries/{id:guid}/retry", (Guid id, HttpContext http, DeliveryCommandHandlers h, CancellationToken ct) => h.RetryAsync(CallerOf(http), id, ct));
        root.MapPost("/test-email", (HttpContext http, DeliveryCommandHandlers h, CancellationToken ct) => h.SendTestEmailAsync(CallerOf(http), ct));
    }

    private static Caller CallerOf(HttpContext http) => Caller.From(http.User) ?? throw new InvalidOperationException("No signed-in caller on an authorized route.");

    /// <summary>Builds the catalogue at startup, so an invalid template stops the host instead of a send.</summary>
    private sealed class ValidateCatalog(EventCatalog catalog) : IStartupTask
    {
        public Task RunAsync(CancellationToken ct)
        {
            _ = catalog.All; // resolving the catalogue validates every module's events
            return Task.CompletedTask;
        }
    }
}
