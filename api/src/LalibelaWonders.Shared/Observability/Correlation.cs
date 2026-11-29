using System.Text.RegularExpressions;
using Microsoft.Extensions.Logging;

namespace LalibelaWonders.Shared.Observability;

/// <summary>The correlation ID of the work in progress: one request, or one worker job or outbox
/// message. It follows the work from the web apps through the API into audit rows, outbox
/// messages and the worker, and every log line carries it.</summary>
public static partial class Correlation
{
    public const string Header = "X-Correlation-Id";

    private static readonly AsyncLocal<string?> Ambient = new();

    public static string? Current => Ambient.Value;

    public static string New() => Guid.NewGuid().ToString("N");

    /// <summary>Accepts an ID from a caller only in a shape that's safe to store and log.</summary>
    public static bool IsValid(string? id) => id is not null && Shape().IsMatch(id);

    /// <summary>Makes <paramref name="id"/> current, and puts it on every log line <paramref name="logger"/>'s
    /// provider writes, until the result is disposed.</summary>
    public static IDisposable Begin(string id, ILogger? logger = null)
    {
        var previous = Ambient.Value;
        var scope = logger?.BeginScope(new Dictionary<string, object?> { ["CorrelationId"] = id });
        Ambient.Value = id;
        return new Restore(previous, scope);
    }

    private sealed class Restore(string? previous, IDisposable? scope) : IDisposable
    {
        public void Dispose()
        {
            Ambient.Value = previous;
            scope?.Dispose();
        }
    }

    [GeneratedRegex("^[A-Za-z0-9._-]{8,64}$")]
    private static partial Regex Shape();
}
