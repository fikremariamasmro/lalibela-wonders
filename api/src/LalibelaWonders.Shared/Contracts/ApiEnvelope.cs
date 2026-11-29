using LalibelaWonders.Shared.Observability;

namespace LalibelaWonders.Shared.Contracts;

/// <summary>The shape of every API response. <c>Errors</c> maps a field name to its messages for a validation failure.</summary>
public sealed record ApiEnvelope(bool Success, string Message, string? Code = null, IReadOnlyDictionary<string, string[]>? Errors = null)
{
    public string? CorrelationId { get; init; } = Correlation.Current;

    public static ApiEnvelope Ok(string message = "OK") => new(true, message);
    public static ApiEnvelope Fail(string message, string? code = null, IReadOnlyDictionary<string, string[]>? errors = null) => new(false, message, code, errors);
}

public sealed record ApiEnvelope<T>(bool Success, string Message, T? Data, string? Code = null)
{
    public string? CorrelationId { get; init; } = Correlation.Current;

    public static ApiEnvelope<T> Ok(T data, string message = "OK") => new(true, message, data);
    public static ApiEnvelope<T> Fail(string message, string? code = null) => new(false, message, default, code);
}
