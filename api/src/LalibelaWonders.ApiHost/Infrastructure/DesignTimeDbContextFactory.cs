using LalibelaWonders.Shared.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace LalibelaWonders.ApiHost.Infrastructure;

/// <summary>For <c>dotnet ef migrations add</c>: the model needs no live database, so the local
/// development connection string is enough.</summary>
public sealed class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    public AppDbContext CreateDbContext(string[] args)
    {
        HostModules.RegisterSchemas();
        var options = new DbContextOptionsBuilder<AppDbContext>();
        HostDatabase.Configure(options, Environment.GetEnvironmentVariable("ConnectionStrings__Postgres")
            ?? "Host=localhost;Port=7201;Database=lalibela_dev;Username=lalibela;Password=lalibela_dev_only");
        return new AppDbContext(options.Options);
    }
}
