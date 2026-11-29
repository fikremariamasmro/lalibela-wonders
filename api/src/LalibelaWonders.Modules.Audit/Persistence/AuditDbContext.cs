using LalibelaWonders.Shared.Persistence;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Audit.Persistence;

/// <summary>Reads the audit log every module writes. The table and its mapping belong to Shared
/// (<see cref="ModuleDbContext.AuditLogs"/>); this module adds none of its own.</summary>
public sealed class AuditDbContext(DbContextOptions<AuditDbContext> options) : ModuleDbContext(options)
{
    public const string Schema = "audit";
}
