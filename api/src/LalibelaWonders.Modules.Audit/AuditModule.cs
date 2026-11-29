using LalibelaWonders.Modules.Audit.Commands;
using LalibelaWonders.Modules.Audit.Contracts;
using LalibelaWonders.Modules.Audit.Infrastructure;
using LalibelaWonders.Modules.Audit.Persistence;
using LalibelaWonders.Modules.Audit.Queries;
using LalibelaWonders.Shared;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Hosting;
using LalibelaWonders.Shared.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace LalibelaWonders.Modules.Audit;

/// <summary>Search and export of the audit log every module writes (docs/modules/audit).</summary>
public sealed class AuditModule : IModule
{
    public string Code => "audit";

    public void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddModuleDbContext<AuditDbContext>();
        services.AddSingleton<IPermissionCatalog, AuditPermissions>();
        services.AddSingleton<IAuditActionCatalog, AuditOwnActions>();
        services.AddSingleton<ActionCatalog>();
        services.AddScoped<AuditSearch>();
        services.AddScoped<AuditQueryHandlers>();
        services.AddScoped<AuditExportCommandHandlers>();
        services.AddScoped<IStartupTask, ValidateCatalog>();
    }

    public void MapEndpoints(IEndpointRouteBuilder app)
    {
        var root = app.MapGroup("/api/v1/audit").WithTags("Audit").RequireAuthorization();
        root.MapGet("/entries", ([AsParameters] AuditFilter filter, string? cursor, int? limit, HttpContext http, AuditQueryHandlers h, CancellationToken ct) =>
            h.SearchAsync(CallerOf(http), filter, cursor, limit, ct));
        root.MapGet("/actions", (HttpContext http, AuditQueryHandlers h) => h.Actions(CallerOf(http)));
        root.MapPost("/exports", (AuditFilter? filter, HttpContext http, AuditExportCommandHandlers h, CancellationToken ct) =>
            h.ExportAsync(CallerOf(http), filter, ct))
            .Produces(StatusCodes.Status200OK, contentType: "text/csv");
    }

    private static Caller CallerOf(HttpContext http) => Caller.From(http.User) ?? throw new InvalidOperationException("No signed-in caller on an authorized route.");

    /// <summary>Builds the action catalogue at startup, so a malformed or duplicated code stops the host.</summary>
    private sealed class ValidateCatalog(ActionCatalog catalog) : IStartupTask
    {
        public Task RunAsync(CancellationToken ct)
        {
            _ = catalog.All;
            return Task.CompletedTask;
        }
    }
}
