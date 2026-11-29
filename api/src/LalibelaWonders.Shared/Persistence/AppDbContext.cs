using System.Reflection;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Outbox;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Shared.Persistence;

/// <summary>The migration model for the whole schema, and the context for work that spans it
/// (migrations, seeding, the worker's outbox dispatch). Every module calls
/// <see cref="RegisterModuleAssembly"/> from its <see cref="IModule.AddServices"/>, so its tables are
/// part of the schema without this project referencing a module. At run time modules use their
/// own <see cref="ModuleDbContext"/>.</summary>
public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    private static readonly List<Assembly> ModuleAssemblies = [];
    private static readonly Lock Gate = new();

    public static void RegisterModuleAssembly(Assembly assembly)
    {
        lock (Gate)
        {
            if (!ModuleAssemblies.Contains(assembly)) ModuleAssemblies.Add(assembly);
        }
    }

    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<OutboxMessage> OutboxMessages => Set<OutboxMessage>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
        Assembly[] modules;
        lock (Gate) modules = [.. ModuleAssemblies];
        foreach (var assembly in modules) modelBuilder.ApplyConfigurationsFromAssembly(assembly);
    }
}
