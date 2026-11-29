using LalibelaWonders.Shared.Observability;

namespace LalibelaWonders.ApiHost.Infrastructure;

/// <summary>Gives each request its correlation ID (the caller's X-Correlation-Id when well-formed,
/// else the trace ID), echoes it, makes the client IP available to audit rows, and logs one access
/// line per request. Only the path is logged: query strings can carry codes and tokens.</summary>
public sealed class CorrelationMiddleware(RequestDelegate next, ILogger<CorrelationMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        var sent = context.Request.Headers[Correlation.Header].ToString();
        var id = Correlation.IsValid(sent) ? sent : System.Diagnostics.Activity.Current?.TraceId.ToString() ?? Correlation.New();
        context.Response.OnStarting(() =>
        {
            context.Response.Headers[Correlation.Header] = id;
            return Task.CompletedTask;
        });
        using var correlation = Correlation.Begin(id, logger);
        using var origin = RequestOrigin.Begin(context.Connection.RemoteIpAddress?.ToString());
        var started = System.Diagnostics.Stopwatch.GetTimestamp();
        try
        {
            await next(context);
        }
        finally
        {
            if (!context.Request.Path.StartsWithSegments("/health"))
                logger.LogInformation("{Method} {Path} responded {StatusCode} in {ElapsedMs:0} ms for user {UserId}",
                    context.Request.Method, context.Request.Path.Value, context.Response.StatusCode,
                    System.Diagnostics.Stopwatch.GetElapsedTime(started).TotalMilliseconds,
                    context.User.FindFirst("sub")?.Value ?? "anonymous");
        }
    }
}
