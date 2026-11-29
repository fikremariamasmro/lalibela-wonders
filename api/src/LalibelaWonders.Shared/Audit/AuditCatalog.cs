namespace LalibelaWonders.Shared.Audit;

/// <summary>What an audited action means for someone reading the log (docs/modules/audit/domain-model.md).</summary>
public enum AuditOutcome
{
    /// <summary>Something was done or granted: invited, published, confirmed, signed in.</summary>
    Success,
    /// <summary>An ordinary change: settings saved, roles changed, an export taken.</summary>
    Change,
    /// <summary>Something was stopped, undone or taken away: deactivated, revoked, reset.</summary>
    Warning,
    /// <summary>Something failed or needs looking into: a failed sign-in, a locked account, a reused session.</summary>
    Critical,
}

/// <summary>One action code a module writes, with what it means in words.</summary>
public sealed record AuditActionDefinition(string Code, string Description, AuditOutcome Outcome);

/// <summary>Registered by each module for the action codes in its <c>&lt;Module&gt;AuditActions</c> class.
/// The Audit module reads them all to describe and filter the log.</summary>
public interface IAuditActionCatalog
{
    IEnumerable<AuditActionDefinition> Actions { get; }
}

/// <summary>Marks a public command-handler method that writes no audit row, and says why. The
/// architecture tests require every other public command method to audit.</summary>
[AttributeUsage(AttributeTargets.Method, AllowMultiple = false)]
public sealed class NotAuditedAttribute(string reason) : Attribute
{
    public string Reason { get; } = reason;
}
