using System.Diagnostics;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Observability;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace LalibelaWonders.ApiHost.Infrastructure;

/// <summary>Answers every exception a handler didn't catch in the API's envelope, never with
/// exception details: a request the API couldn't read keeps its 4xx status, anything else is a
/// 500 carrying a reference that finds the logged error.</summary>
public sealed class ApiExceptionHandler(ILogger<ApiExceptionHandler> logger) : IExceptionHandler
{
    private const string StringTooLong = "22001";

    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken ct)
    {
        if (exception is OperationCanceledException && context.RequestAborted.IsCancellationRequested) return true;

        var (status, message, code) = exception switch
        {
            BadHttpRequestException { StatusCode: StatusCodes.Status413PayloadTooLarge } =>
                (StatusCodes.Status413PayloadTooLarge, "The request is too large.", ErrorCodes.RequestTooLarge),
            BadHttpRequestException bad => (bad.StatusCode, "The request couldn't be read. Check that it is valid JSON of the expected shape.", ErrorCodes.BadRequest),
            DbUpdateException { InnerException: PostgresException { SqlState: StringTooLong } } =>
                (StatusCodes.Status400BadRequest, "A value is longer than allowed.", ErrorCodes.BadRequest),
            _ => (StatusCodes.Status500InternalServerError, "", ErrorCodes.ServerError),
        };

        if (status >= 500)
        {
            var reference = Correlation.Current ?? Activity.Current?.TraceId.ToString() ?? context.TraceIdentifier;
            logger.LogError(exception, "Unhandled error {Reference} on {Method} {Path}", reference, context.Request.Method, context.Request.Path);
            message = $"Something went wrong on our side. Reference: {reference}.";
        }
        else
        {
            logger.LogInformation("Rejected {Method} {Path} with {Status}: {Reason}", context.Request.Method, context.Request.Path, status, exception.Message);
        }

        context.Response.StatusCode = status;
        await context.Response.WriteAsJsonAsync(ApiEnvelope.Fail(message, code), ct);
        return true;
    }
}
