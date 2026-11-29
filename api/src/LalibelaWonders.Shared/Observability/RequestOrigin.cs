namespace LalibelaWonders.Shared.Observability;

/// <summary>The client IP of the request in progress, as resolved by the host's forwarded-headers
/// handling. Empty for the worker's own work.</summary>
public static class RequestOrigin
{
    private static readonly AsyncLocal<string?> Ambient = new();

    public static string? ClientIp => Ambient.Value;

    public static IDisposable Begin(string? clientIp)
    {
        var previous = Ambient.Value;
        Ambient.Value = clientIp;
        return new Restore(previous);
    }

    private sealed class Restore(string? previous) : IDisposable
    {
        public void Dispose() => Ambient.Value = previous;
    }
}
