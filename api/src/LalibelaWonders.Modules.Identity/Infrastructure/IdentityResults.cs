using LalibelaWonders.Shared.Contracts;
using Microsoft.AspNetCore.Http;

namespace LalibelaWonders.Modules.Identity.Infrastructure;

/// <summary>Identity's repeated answers. Every sign-in failure is the same answer, whatever the reason.</summary>
internal static class IdentityResults
{
    public const string InvalidCredentialsCode = "invalid_credentials";
    public const string InvalidCodeCode = "invalid_code";
    public const string SessionExpiredCode = "session_expired";

    public static IResult InvalidCredentials() =>
        Results.Json(ApiEnvelope.Fail("Email or password is incorrect.", InvalidCredentialsCode), statusCode: StatusCodes.Status401Unauthorized);

    public static IResult InvalidCode() =>
        Results.Json(ApiEnvelope.Fail("That code didn't work. Check the time on your phone and try again.", InvalidCodeCode), statusCode: StatusCodes.Status401Unauthorized);

    public static IResult InvalidEmailCode() =>
        Results.Json(ApiEnvelope.Fail("That code didn't work. Use the latest code we emailed: each works once, for 10 minutes.", InvalidCodeCode), statusCode: StatusCodes.Status401Unauthorized);

    public static IResult SessionExpired() =>
        Results.Json(ApiEnvelope.Fail("Your sign-in has expired. Please sign in again.", SessionExpiredCode), statusCode: StatusCodes.Status401Unauthorized);

    public const string AlreadyRefreshedCode = "already_refreshed";

    /// <summary>Another request from the same device refreshed a moment ago: keep the tokens it got.</summary>
    public static IResult AlreadyRefreshed() =>
        Results.Json(ApiEnvelope.Fail("This session was just refreshed by another request.", AlreadyRefreshedCode), statusCode: StatusCodes.Status409Conflict);

    public static IResult LinkInvalid() =>
        ApiResults.Validation("This link has expired or was already used. Ask for a new one.");
}
