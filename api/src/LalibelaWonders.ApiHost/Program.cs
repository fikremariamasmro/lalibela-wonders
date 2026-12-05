using Npgsql;
using LalibelaWonders.Shared.Http;
using OpenTelemetry.Metrics;
using OpenTelemetry.Trace;
using System.Net;
using LalibelaWonders.ApiHost.Infrastructure;
using LalibelaWonders.Shared;
using LalibelaWonders.Shared.Configuration;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Hosting;
using LalibelaWonders.Shared.Persistence;
using LalibelaWonders.Senders.Revalidation;
using LalibelaWonders.Storage.Files;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);
StartupSecrets.EnsureConfigured(builder.Configuration, builder.Environment, issuesTokens: true);

builder.Logging.ClearProviders();
if (builder.Environment.IsDevelopment()) builder.Logging.AddSimpleConsole(o => { o.IncludeScopes = true; o.SingleLine = true; });
else builder.Logging.AddJsonConsole(o => { o.IncludeScopes = true; o.UseUtcTimestamp = true; });

// No server banner; bodies past a small limit are refused before anything reads them. An upload
// endpoint raises its own limit.
builder.WebHost.ConfigureKestrel(o =>
{
    o.AddServerHeader = false;
    o.Limits.MaxRequestBodySize = builder.Configuration.GetValue<long?>("RequestLimits:MaxBodyBytes") ?? 256 * 1024;
});
// Traces and metrics, when a collector is configured; health probes aren't traced (docs/standards/observability.md).
builder.Services.AddTelemetry(builder.Configuration, "lw-api", AppVersion.Current,
    tracing: t => t.AddAspNetCoreInstrumentation(o => o.Filter = http => !http.Request.Path.StartsWithSegments("/health")).AddNpgsql(),
    metrics: m => m.AddAspNetCoreInstrumentation());
builder.Services.AddTurnstile();
builder.Services.AddExceptionHandler<ApiExceptionHandler>();
builder.Services.AddProblemDetails();
builder.Services.Configure<RouteHandlerOptions>(o => o.ThrowOnBadRequest = true);

// The reverse proxy and the web apps' servers name the client in X-Forwarded-For; it is believed
// only from these networks.
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    o.KnownIPNetworks.Clear();
    o.KnownProxies.Clear();
    foreach (var network in builder.Configuration.GetSection("ReverseProxy:KnownNetworks").Get<string[]>() ?? [])
        o.KnownIPNetworks.Add(System.Net.IPNetwork.Parse(network));
    foreach (var proxy in builder.Configuration.GetSection("ReverseProxy:KnownProxies").Get<string[]>() ?? [])
        o.KnownProxies.Add(IPAddress.Parse(proxy));
});

var connectionString = builder.Configuration.GetConnectionString("Postgres")
    ?? throw new InvalidOperationException("ConnectionStrings:Postgres is missing.");
builder.Services.AddHostDatabase(connectionString);

builder.Services.AddDataProtection()
    .SetApplicationName("lalibela-wonders")
    .PersistKeysToFileSystem(new DirectoryInfo(builder.Configuration["DataProtection:KeyPath"] ?? Path.Combine(builder.Environment.ContentRootPath, "dp-keys")));

builder.Services.AddCors(o => o.AddDefaultPolicy(policy => policy
    .WithOrigins(builder.Configuration.GetSection("AllowedOrigins").Get<string[]>() ?? [])
    .AllowAnyHeader().AllowAnyMethod().AllowCredentials()));
builder.Services.AddApiRateLimiting(builder.Configuration);
builder.Services.AddApiAuthentication(builder.Configuration);
builder.Services.AddHealthChecks().AddNpgSql(connectionString, name: "postgres", tags: ["ready"]);
builder.Services.AddOpenApi();
builder.Services.AddSingleton(TimeProvider.System);

var modules = HostModules.Create();
foreach (var module in modules) module.AddServices(builder.Services, builder.Configuration);
HostModules.RegisterSchemas();
// Object storage for media: R2 on the servers, RustFS locally (ADR 0014).
builder.Services.AddFileStorage(builder.Configuration);
// The modules' outbox handlers need it to be constructible here too (the worker is what runs them).
builder.Services.AddPageRevalidation(builder.Configuration);

var app = builder.Build();

await using (var scope = app.Services.CreateAsyncScope())
{
    if (app.Configuration.GetValue("Database:MigrateOnStartup", false))
        await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
    foreach (var task in scope.ServiceProvider.GetServices<IStartupTask>()) await task.RunAsync(CancellationToken.None);
}

app.UseForwardedHeaders();
app.UseMiddleware<CorrelationMiddleware>();
app.UseMiddleware<SecurityHeaders>();
// The files host answers pictures only, and pictures answer nowhere else (BranaPay's files origin).
app.UseFilesOrigin();
app.UseExceptionHandler();
app.UseStatusCodePages(async context =>
{
    var response = context.HttpContext.Response;
    if (response.ContentLength is null && string.IsNullOrEmpty(response.ContentType))
        await response.WriteAsJsonAsync(response.StatusCode switch
        {
            StatusCodes.Status401Unauthorized => ApiEnvelope.Fail("Sign in to continue.", ErrorCodes.Unauthenticated),
            StatusCodes.Status403Forbidden => ApiEnvelope.Fail("Not permitted.", ErrorCodes.NotPermitted),
            StatusCodes.Status404NotFound => ApiEnvelope.Fail("Not found.", ErrorCodes.NotFound),
            StatusCodes.Status405MethodNotAllowed => ApiEnvelope.Fail("That method isn't allowed here.", ErrorCodes.BadRequest),
            _ => ApiEnvelope.Fail("The request was refused.", ErrorCodes.BadRequest),
        });
});
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapHealthChecks("/health", new HealthCheckOptions { Predicate = _ => false }).AllowAnonymous();
app.MapHealthChecks("/health/ready", new HealthCheckOptions { Predicate = check => check.Tags.Contains("ready") }).AllowAnonymous();
app.MapGet("/robots.txt", (HttpContext context, IConfiguration configuration) => Results.Text(
    context.Items.ContainsKey(FilesOrigin.ItemKey) && AppEnvironment.From(configuration) == DeploymentKind.Production ? SecurityHeaders.FilesRobotsTxt : SecurityHeaders.RobotsTxt,
    "text/plain")).ExcludeFromDescription();
app.MapFilesOrigin();
app.MapGet("/api/v1/meta", (IConfiguration configuration) => ApiResults.Ok(new
{
    name = "Lalibela Wonders API",
    environment = AppEnvironment.From(configuration).ToString().ToLowerInvariant(),
    version = AppVersion.Current,
})).WithName("GetMeta");

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference();
}

foreach (var module in modules) module.MapEndpoints(app);

await app.RunAsync();

/// <summary>Exposed for the integration tests' WebApplicationFactory.</summary>
public partial class Program;
