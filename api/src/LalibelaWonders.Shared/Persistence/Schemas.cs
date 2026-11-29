namespace LalibelaWonders.Shared.Persistence;

/// <summary>The Postgres schemas the shared kernel owns. Each module names its own after its code.</summary>
public static class Schemas
{
    public const string Audit = "audit";
    public const string Outbox = "outbox";
}
