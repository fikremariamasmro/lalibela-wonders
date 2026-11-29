using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;

namespace LalibelaWonders.Modules.Audit;

public static class AuditPermissionCodes
{
    public const string LogView = "audit.log.view";
    public const string LogExport = "audit.log.export";
}

internal sealed class AuditPermissions : IPermissionCatalog
{
    public IEnumerable<PermissionDefinition> Permissions =>
    [
        new(AuditPermissionCodes.LogView, "Search the audit log and see a record's history", Sensitive: true),
        new(AuditPermissionCodes.LogExport, "Download the audit log as CSV", Sensitive: true),
    ];
}

/// <summary>The Audit module's own action: taking the log out of the platform.</summary>
public static class AuditAuditActions
{
    public const string LogExported = "audit.log.exported";
}

internal sealed class AuditOwnActions : IAuditActionCatalog
{
    public IEnumerable<AuditActionDefinition> Actions =>
    [
        new(AuditAuditActions.LogExported, "Exported the audit log", AuditOutcome.Change),
    ];
}
