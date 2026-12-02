using System.Diagnostics.Metrics;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using OpenTelemetry.Metrics;
using OpenTelemetry.Resources;
using OpenTelemetry.Trace;

namespace LalibelaWonders.Shared.Hosting;

/// <summary>
/// Traces and metrics over OpenTelemetry (docs/standards/observability.md). Off unless OTEL_EXPORTER_OTLP_ENDPOINT is set
/// (with OTEL_EXPORTER_OTLP_HEADERS for the collector's key), so local runs and tests export nothing. Hosts add their own
/// database tracing (Npgsql), as Shared stays free of database providers.
/// </summary>
public static class Telemetry
{
    public const string MeterName = "LalibelaWonders";

    /// <summary>The app's own instruments: outbox lag, deliveries, payments waiting (see OpsMetrics in the worker).</summary>
    public static readonly Meter Meter = new(MeterName);

    public static bool Enabled(IConfiguration configuration) => !string.IsNullOrWhiteSpace(configuration["OTEL_EXPORTER_OTLP_ENDPOINT"]);

    public static IServiceCollection AddTelemetry(this IServiceCollection services, IConfiguration configuration, string service, string version,
        Action<TracerProviderBuilder>? tracing = null, Action<MeterProviderBuilder>? metrics = null)
    {
        if (!Enabled(configuration)) return services;
        var environment = configuration["DEPLOYMENT_ENVIRONMENT"] ?? configuration["ASPNETCORE_ENVIRONMENT"] ?? configuration["DOTNET_ENVIRONMENT"] ?? "production";
        services.AddOpenTelemetry()
            .ConfigureResource(r => r.AddService(service, serviceNamespace: "lalibela-wonders", serviceVersion: version)
                .AddAttributes([new("deployment.environment.name", environment)]))
            .WithTracing(t =>
            {
                t.AddHttpClientInstrumentation();
                tracing?.Invoke(t);
                t.AddOtlpExporter();
            })
            .WithMetrics(m =>
            {
                m.AddHttpClientInstrumentation().AddRuntimeInstrumentation().AddMeter(MeterName);
                metrics?.Invoke(m);
                m.AddOtlpExporter();
            });
        return services;
    }
}
