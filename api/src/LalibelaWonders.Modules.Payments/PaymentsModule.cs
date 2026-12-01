using LalibelaWonders.Modules.Payments.Commands;
using LalibelaWonders.Modules.Payments.Contracts;
using LalibelaWonders.Modules.Payments.Infrastructure;
using LalibelaWonders.Modules.Payments.Persistence;
using LalibelaWonders.Modules.Payments.Queries;
using LalibelaWonders.Shared;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Hosting;
using LalibelaWonders.Shared.Http;
using LalibelaWonders.Shared.Notifications;
using LalibelaWonders.Shared.Payments;
using LalibelaWonders.Shared.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace LalibelaWonders.Modules.Payments;

/// <summary>What customers owe and have paid, recorded by staff for now (docs/modules/payments, ADR 0007).</summary>
public sealed class PaymentsModule : IModule
{
    public string Code => "payments";

    public void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddModuleDbContext<PaymentsDbContext>();
        services.AddSingleton<IPermissionCatalog, PaymentsPermissions>();
        services.AddSingleton<IAuditActionCatalog, PaymentsAuditCatalog>();
        services.AddSingleton<INotificationCatalog, PaymentsEvents>();
        services.AddScoped<Ledger>();
        services.AddScoped<IPaymentLedger>(sp => sp.GetRequiredService<Ledger>());
        services.AddScoped<PaymentCommandHandlers>();
        services.AddScoped<PaymentQueryHandlers>();
        services.AddHttpClient(ExchangeRatesJob.Client, c => { c.Timeout = TimeSpan.FromSeconds(15); c.DefaultRequestHeaders.UserAgent.ParseAdd("LalibelaWonders/1.0"); });
        services.AddScoped<IRecurringJob, ExchangeRatesJob>();
    }

    public void MapEndpoints(IEndpointRouteBuilder app)
    {
        app.MapGet("/api/v1/public/payments/rates", (PaymentQueryHandlers h, CancellationToken ct) => h.RatesAsync(ct))
            .WithTags("Payments (public)").AllowAnonymous().RequireRateLimiting(RateLimitPolicies.PublicRead);

        var g = app.MapGroup("/api/v1/payments").WithTags("Payments").RequireAuthorization();
        g.MapGet("/payments", (string? ownerType, Guid? ownerId, string? status, DateOnly? from, DateOnly? to, string? search, int? page, int? pageSize, HttpContext http, PaymentQueryHandlers h, CancellationToken ct) =>
            h.ListAsync(CallerOf(http), ownerType, ownerId, status, from, to, search, page, pageSize, ct));
        g.MapGet("/ledger/{ownerType}/{ownerId:guid}", (string ownerType, Guid ownerId, HttpContext http, PaymentQueryHandlers h, CancellationToken ct) => h.LedgerAsync(CallerOf(http), ownerType, ownerId, ct));
        g.MapPost("/payments", (RecordPaymentRequest body, HttpContext http, PaymentCommandHandlers h, CancellationToken ct) => h.RecordPaymentAsync(CallerOf(http), body, ct));
        g.MapPost("/refunds", (RecordRefundRequest body, HttpContext http, PaymentCommandHandlers h, CancellationToken ct) => h.RecordRefundAsync(CallerOf(http), body, ct));
        g.MapPost("/payments/{id:guid}/confirm", (Guid id, HttpContext http, PaymentCommandHandlers h, CancellationToken ct) => h.ConfirmAsync(CallerOf(http), id, ct));
        g.MapPost("/payments/{id:guid}/reject", (Guid id, RejectRequest body, HttpContext http, PaymentCommandHandlers h, CancellationToken ct) => h.RejectAsync(CallerOf(http), id, body, ct));
        g.MapGet("/instructions/{site}", (string site, HttpContext http, PaymentQueryHandlers h, CancellationToken ct) => h.InstructionsAsync(CallerOf(http), site, ct));
        g.MapPut("/instructions/{site}", (string site, InstructionsRequest body, HttpContext http, PaymentCommandHandlers h, CancellationToken ct) => h.SaveInstructionsAsync(CallerOf(http), site, body, ct));
    }

    private static Caller CallerOf(HttpContext http) => Caller.From(http.User) ?? throw new InvalidOperationException("No signed-in caller on an authorized route.");
}
