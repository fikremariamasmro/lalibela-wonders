using LalibelaWonders.ApiHost.Infrastructure;
using LalibelaWonders.Shared.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using LalibelaWonders.Shared.Hosting;
using LalibelaWonders.Shared.Notifications;
using LalibelaWonders.Shared.Outbox;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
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

    /// <summary>Senders that record what they're asked to send, standing in for Zoho and the push services.</summary>
    public RecordingSender Email { get; } = new(NotificationChannels.Email);
    public RecordingSender Push { get; } = new(NotificationChannels.Push);

    /// <summary>Runs the worker's side once: the outbox (notification requests become deliveries), then sending, until both are idle.</summary>
    public async Task PumpNotificationsAsync()
    {
        for (var round = 0; round < 10; round++)
        {
            await using var scope = Factory.Services.CreateAsyncScope();
            var sp = scope.ServiceProvider;
            var outbox = new OutboxDispatcher(sp.GetRequiredService<AppDbContext>(), sp.GetServices<IOutboxHandler>(),
                NullLogger<OutboxDispatcher>.Instance, TimeProvider.System);
            var staged = await outbox.DispatchDueAsync(CancellationToken.None);
            var sent = await sp.GetServices<IRecurringJob>().Single(j => j.Name == "notifications.dispatch").RunAsync(CancellationToken.None);
            if (staged == 0 && sent == 0) return;
        }
    }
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
            host.UseSetting("RateLimits:SignInPerMinute", "1000");
            host.UseSetting("Jwt:SigningKey", "integration-tests-signing-key-0123456789abcdef");
            host.UseSetting("Bootstrap:Admin:Email", IdentityClient.BootstrapEmail);
            host.UseSetting("Bootstrap:Admin:Password", IdentityClient.BootstrapPassword);
            host.UseSetting("Bootstrap:Admin:FullName", "Bootstrap Admin");
            host.UseSetting("Admin:PublicUrl", "https://admin.test.example");
            host.UseSetting("Email:MaxPerMinute", "100000");
            host.UseSetting("Email:MaxPerDay", "0");
            host.UseSetting("WebPush:PublicKey", "BTestPublicKeyForTheIntegrationTests");
            host.ConfigureServices(services =>
            {
                services.AddSingleton(Email);
                services.AddSingleton(Push);
                services.AddSingleton<INotificationSender>(Email);
                services.AddSingleton<INotificationSender>(Push);
                services.AddSingleton<INotificationCatalog, TestEvents>();
            });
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
