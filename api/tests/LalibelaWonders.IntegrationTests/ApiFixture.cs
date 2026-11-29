using LalibelaWonders.ApiHost.Infrastructure;
using LalibelaWonders.Shared.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Testcontainers.PostgreSql;
using Xunit;

namespace LalibelaWonders.IntegrationTests;

/// <summary>One real Postgres per test run, migrated through the API's own startup, and the API
/// running in memory against it. Triggers and constraints only exist in a real database.</summary>
public sealed class ApiFixture : IAsyncLifetime
{
    private readonly PostgreSqlContainer container = new PostgreSqlBuilder("postgres:17-alpine")
        .WithDatabase("lalibela_test")
        .WithUsername("lalibela")
        .WithPassword("lalibela_test_only")
        .Build();

    public WebApplicationFactory<Program> Factory { get; private set; } = null!;
    public string ConnectionString => container.GetConnectionString();

    public async Task InitializeAsync()
    {
        await container.StartAsync();
        Factory = new WebApplicationFactory<Program>().WithWebHostBuilder(host =>
        {
            host.UseEnvironment("Development");
            host.UseSetting("ConnectionStrings:Postgres", ConnectionString);
            host.UseSetting("Database:MigrateOnStartup", "true");
            host.UseSetting("DataProtection:KeyPath", Path.Combine(Path.GetTempPath(), "lw-tests-dp-keys"));
            host.UseSetting("RateLimits:PublicWritePerMinute", "1000");
        });
        _ = Factory.Server; // starts the host, which applies the migrations
    }

    public AppDbContext NewDbContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>();
        HostDatabase.Configure(options, ConnectionString);
        return new AppDbContext(options.Options);
    }

    public async Task DisposeAsync()
    {
        await Factory.DisposeAsync();
        await container.DisposeAsync();
    }
}

[CollectionDefinition(Name)]
public sealed class ApiCollection : ICollectionFixture<ApiFixture>
{
    public const string Name = "api";
}
