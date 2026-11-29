using LalibelaWonders.Shared.Persistence;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.ApiHost.Infrastructure;

/// <summary>Connects the migration context and every module context to Postgres with snake_case
/// names. Migrations live in this assembly; the worker connects the same way.</summary>
public static class HostDatabase
{
    public const string HistoryTable = "__ef_migrations_history";

    public static void Configure(DbContextOptionsBuilder options, string connectionString) =>
        options
            .UseNpgsql(connectionString, npgsql => npgsql
                .MigrationsAssembly(typeof(HostDatabase).Assembly.GetName().Name)
                .MigrationsHistoryTable(HistoryTable, "public"))
            .UseSnakeCaseNamingConvention();

    public static IServiceCollection AddHostDatabase(this IServiceCollection services, string connectionString)
    {
        services.AddDbContext<AppDbContext>(options => Configure(options, connectionString));
        services.ConfigureModuleDbContexts((_, options) => Configure(options, connectionString));
        return services;
    }
}
