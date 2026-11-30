namespace LalibelaWonders.Shared.Contracts;

/// <summary>Stable machine-readable codes for <see cref="ApiEnvelope.Code"/>; clients branch on these, never on messages.</summary>
public static class ErrorCodes
{
    public const string BadRequest = "bad_request";
    public const string ValidationError = "validation_error";
    public const string NotFound = "not_found";
    public const string NotPermitted = "not_permitted";
    public const string Unauthenticated = "unauthenticated";
    public const string Conflict = "conflict";
    public const string RateLimited = "rate_limited";
    public const string RequestTooLarge = "request_too_large";
    public const string UnsupportedMediaType = "unsupported_media_type";
    public const string ServerError = "server_error";
}
