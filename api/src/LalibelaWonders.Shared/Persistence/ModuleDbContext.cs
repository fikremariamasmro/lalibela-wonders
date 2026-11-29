using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Outbox;
using LalibelaWonders.Shared.Persistence.Configurations;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace LalibelaWonders.Shared.Persistence;

/// <summary>A module's own view of the database: its entities, plus the audit log and outbox, so
/// an audited change and the side effects it causes save in one transaction. Each module derives
/// one context and maps only the configurations in its own assembly. The schema is migrated from
/// one ordered history in the API host (<see cref="AppDbContext"/>).</summary>
public abstract class ModuleDbContext(DbContextOptions options) : DbContext(options)
{
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<OutboxMessage> OutboxMessages => Set<OutboxMessage>();

    /// <summary>Records an audit entry that saves with this context's next save.</summary>
    public void Audit(Guid? actorUserId, string action, string entityType, string entityId, string? details = null) =>
        AuditLogs.Add(AuditEntries.Create(actorUserId, action, entityType, entityId, details));

    /// <summary>Stages a side effect that saves with this context's next save.</summary>
    public void Stage(string type, string payload) => OutboxMessages.Add(OutboxMessage.Create(type, payload));

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfiguration(new AuditLogConfiguration());
        modelBuilder.ApplyConfiguration(new OutboxMessageConfiguration());
        modelBuilder.ApplyConfigurationsFromAssembly(GetType().Assembly);
    }
}

/// <summary>How the host connects every module context (provider, naming convention). Modules stay provider-agnostic.</summary>
public sealed class ModuleDbContextSetup(Action<IServiceProvider, DbContextOptionsBuilder> configure)
{
    public void Apply(IServiceProvider services, DbContextOptionsBuilder options) => configure(services, options);
}

public static class ModuleDbContextRegistration
{
    /// <summary>Called by a module to register its context; the host's <see cref="ModuleDbContextSetup"/> connects it.</summary>
    public static IServiceCollection AddModuleDbContext<TContext>(this IServiceCollection services) where TContext : ModuleDbContext =>
        services.AddDbContext<TContext>((sp, options) => sp.GetRequiredService<ModuleDbContextSetup>().Apply(sp, options));

    /// <summary>Called by a host once, before any module context is first resolved.</summary>
    public static IServiceCollection ConfigureModuleDbContexts(this IServiceCollection services, Action<IServiceProvider, DbContextOptionsBuilder> configure) =>
        services.AddSingleton(new ModuleDbContextSetup(configure));
}
