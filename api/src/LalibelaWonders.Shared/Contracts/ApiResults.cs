using Microsoft.AspNetCore.Http;

namespace LalibelaWonders.Shared.Contracts;

/// <summary>The repeated error responses, defined once so every handler answers the same way.</summary>
public static class ApiResults
{
    public static IResult Ok<T>(T data, string message = "OK") => Results.Json(ApiEnvelope<T>.Ok(data, message));

    public static IResult Forbidden(string message = "Not permitted.") =>
        Results.Json(ApiEnvelope.Fail(message, ErrorCodes.NotPermitted), statusCode: StatusCodes.Status403Forbidden);

    public static IResult NotFound(string message) =>
        Results.Json(ApiEnvelope.Fail(message, ErrorCodes.NotFound), statusCode: StatusCodes.Status404NotFound);

    public static IResult Validation(string message, IReadOnlyDictionary<string, string[]>? errors = null) =>
        Results.Json(ApiEnvelope.Fail(message, ErrorCodes.ValidationError, errors), statusCode: StatusCodes.Status400BadRequest);

    public static IResult Conflict(string message) =>
        Results.Json(ApiEnvelope.Fail(message, ErrorCodes.Conflict), statusCode: StatusCodes.Status409Conflict);

    public static IResult Unauthorized(string message = "Sign in to continue.") =>
        Results.Json(ApiEnvelope.Fail(message, ErrorCodes.Unauthenticated), statusCode: StatusCodes.Status401Unauthorized);

    public static IResult TooLarge(string message) =>
        Results.Json(ApiEnvelope.Fail(message, ErrorCodes.RequestTooLarge), statusCode: StatusCodes.Status413PayloadTooLarge);

    public static IResult UnsupportedMediaType(string message) =>
        Results.Json(ApiEnvelope.Fail(message, ErrorCodes.UnsupportedMediaType), statusCode: StatusCodes.Status415UnsupportedMediaType);

    public static IResult Created<T>(T data, string message = "Created.") => Results.Json(ApiEnvelope<T>.Ok(data, message), statusCode: StatusCodes.Status201Created);
}
