using Npgsql;
using LalibelaWonders.Shared.Http;
using LalibelaWonders.Shared.Hosting;
using LalibelaWonders.Modules.Catalog;
using LalibelaWonders.Modules.Bookings;
using LalibelaWonders.Modules.Content;
using LalibelaWonders.Modules.Payments;
using LalibelaWonders.Modules.Shop;
using LalibelaWonders.Modules.Identity;
using LalibelaWonders.Modules.Media;
using LalibelaWonders.Modules.Notifications;
using LalibelaWonders.Senders.Revalidation;
using LalibelaWonders.Senders.Smtp;
using LalibelaWonders.Senders.WebPush;
using LalibelaWonders.Shared;
using LalibelaWonders.Storage.Files;
using LalibelaWonders.Shared.Configuration;
using LalibelaWonders.Shared.Outbox;
using LalibelaWonders.Shared.Persistence;
using LalibelaWonders.Worker;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
StartupSecrets.EnsureConfigured(builder.Configuration, builder.Environment, issuesTokens: false, revalidatesPages: true);

builder.Logging.ClearProviders();
if (builder.Environment.IsDevelopment()) builder.Logging.AddSimpleConsole(o => { o.IncludeScopes = true; o.SingleLine = true; });
else builder.Logging.AddJsonConsole(o => { o.IncludeScopes = true; o.UseUtcTimestamp = true; });
builder.WebHost.ConfigureKestrel(o => o.AddServerHeader = false);

var connectionString = builder.Configuration.GetConnectionString("Postgres")
    ?? throw new InvalidOperationException("ConnectionStrings:Postgres is missing.");
// Same connection shape as the API host (snake_case names); migrations are the API host's.
void Connect(DbContextOptionsBuilder options) => options.UseNpgsql(connectionString).UseSnakeCaseNamingConvention();
builder.Services.AddDbContext<AppDbContext>(Connect);
builder.Services.ConfigureModuleDbContexts((_, options) => Connect(options));

builder.Services.AddDataProtection()
    .SetApplicationName("lalibela-wonders")
    .PersistKeysToFileSystem(new DirectoryInfo(builder.Configuration["DataProtection:KeyPath"] ?? Path.Combine(builder.Environment.ContentRootPath, "dp-keys")));

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddTurnstile();
builder.Services.AddScoped<OutboxDispatcher>();
// One dispatch loop per lane (AddSingleton, not AddHostedService, which keeps only one of a type).
foreach (var lane in Enum.GetValues<OutboxLane>())
    builder.Services.AddSingleton<IHostedService>(sp => new OutboxDispatchWorker(sp.GetRequiredService<IServiceScopeFactory>(), sp.GetRequiredService<ILogger<OutboxDispatchWorker>>(), lane));
builder.Services.AddHostedService<WorkerHeartbeatService>();
builder.Services.AddHostedService<RecurringJobsWorker>();
builder.Services.AddHealthChecks().AddNpgSql(connectionString, name: "postgres", tags: ["ready"]);
// Traces and metrics, when a collector is configured (docs/standards/observability.md).
var gitSha = Path.Combine(AppContext.BaseDirectory, "git-sha.txt");
builder.Services.AddTelemetry(builder.Configuration, "lw-worker", File.Exists(gitSha) ? File.ReadAllText(gitSha).Trim() : "dev", tracing: t => t.AddNpgsql());
if (Telemetry.Enabled(builder.Configuration)) builder.Services.AddHostedService<OpsMetrics>();

// The modules whose outbox handlers and recurring jobs the worker runs, in the API host's order.
IModule[] modules = [new IdentityModule(), new NotificationsModule(), new MediaModule(), new CatalogModule(), new ContentModule(), new PaymentsModule(), new BookingsModule(), new ShopModule()];
foreach (var module in modules)
{
    module.AddServices(builder.Services, builder.Configuration);
    AppDbContext.RegisterModuleAssembly(module.GetType().Assembly);
}

// Senders, configured from the environment; a channel without one waits (docs/modules/notifications).
builder.Services.AddSmtpSender(builder.Configuration);
builder.Services.AddWebPushSender(builder.Configuration);
builder.Services.AddFileStorage(builder.Configuration);
// Tells the public apps which cached pages changed (docs/standards/revalidation.md).
builder.Services.AddPageRevalidation(builder.Configuration);
builder.Services.AddIndexNow(builder.Configuration);

var app = builder.Build();
app.MapHealthChecks("/health", new HealthCheckOptions { Predicate = _ => false });
app.MapHealthChecks("/health/ready", new HealthCheckOptions { Predicate = check => check.Tags.Contains("ready") });
await app.RunAsync();
