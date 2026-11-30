using LalibelaWonders.ApiHost.Infrastructure;
using LalibelaWonders.Shared.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using LalibelaWonders.Shared.Hosting;
using LalibelaWonders.Shared.Notifications;
using LalibelaWonders.Shared.Outbox;
using LalibelaWonders.Shared.Revalidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using DotNet.Testcontainers.Builders;
using DotNet.Testcontainers.Containers;
using Testcontainers.PostgreSql;
using Xunit;

namespace LalibelaWonders.IntegrationTests;

/// <summary>One real Postgres and one RustFS (S3 API, as R2 on the servers) per test run, migrated
/// through the API's own startup, and the API running in memory against them. Triggers, constraints
/// and bucket policies only exist in the real thing.</summary>
public sealed class ApiFixture : IAsyncLifetime
{
    private readonly PostgreSqlContainer container = new PostgreSqlBuilder("postgres:17-alpine")
        .WithDatabase("lalibela_test")
        .WithUsername("lalibela")
        .WithPassword("lalibela_test_only")
        .Build();

    public const string StorageBucket = "lw-test-media";

    private readonly IContainer storage = new ContainerBuilder("rustfs/rustfs:1.0.7")
        .WithEnvironment("RUSTFS_ACCESS_KEY", "lalibela")
        .WithEnvironment("RUSTFS_SECRET_KEY", "lalibela-rustfs-tests-only")
        .WithPortBinding(9000, true)
        .WithWaitStrategy(Wait.ForUnixContainer().UntilHttpRequestIsSucceeded(r => r.ForPort(9000).ForPath("/health")))
        .Build();

    /// <summary>The S3 endpoint from the host, which is also where a browser would load public files.</summary>
    public string StorageUrl => $"http://{storage.Hostname}:{storage.GetMappedPublicPort(9000)}";

    public WebApplicationFactory<Program> Factory { get; private set; } = null!;

    /// <summary>Runs the worker's outbox once until nothing is due: image variants, notification requests.</summary>
    public async Task PumpOutboxAsync()
    {
        for (var round = 0; round < 10; round++)
        {
            await using var scope = Factory.Services.CreateAsyncScope();
            var sp = scope.ServiceProvider;
            var outbox = new OutboxDispatcher(sp.GetRequiredService<AppDbContext>(), sp.GetServices<IOutboxHandler>(),
                NullLogger<OutboxDispatcher>.Instance, TimeProvider.System);
            if (await outbox.DispatchDueAsync(CancellationToken.None) == 0) return;
        }
    }

    /// <summary>Senders that record what they're asked to send, standing in for Zoho and the push services.</summary>
    public RecordingSender Email { get; } = new(NotificationChannels.Email);
    public RecordingSender Push { get; } = new(NotificationChannels.Push);

    /// <summary>Stands in for the worker's calls to the public apps' /api/revalidate.</summary>
    public RecordingRevalidator Revalidator { get; } = new();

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
        await Task.WhenAll(container.StartAsync(), storage.StartAsync());
        Factory = new WebApplicationFactory<Program>().WithWebHostBuilder(host =>
        {
            host.UseEnvironment("Development");
            host.UseSetting("ConnectionStrings:Postgres", ConnectionString);
            host.UseSetting("Database:MigrateOnStartup", "true");
            host.UseSetting("DataProtection:KeyPath", Path.Combine(Path.GetTempPath(), "lw-tests-dp-keys"));
            host.UseSetting("RateLimits:PublicWritePerMinute", "1000");
            host.UseSetting("RateLimits:SignInPerMinute", "1000");
            host.UseSetting("RateLimits:PublicReadPerMinute", "100000");
            host.UseSetting("Jwt:SigningKey", "integration-tests-signing-key-0123456789abcdef");
            host.UseSetting("Bootstrap:Admin:Email", IdentityClient.BootstrapEmail);
            host.UseSetting("Bootstrap:Admin:Password", IdentityClient.BootstrapPassword);
            host.UseSetting("Bootstrap:Admin:FullName", "Bootstrap Admin");
            host.UseSetting("Admin:PublicUrl", "https://admin.test.example");
            host.UseSetting("Email:MaxPerMinute", "100000");
            host.UseSetting("Email:MaxPerDay", "0");
            host.UseSetting("WebPush:PublicKey", "BTestPublicKeyForTheIntegrationTests");
            host.UseSetting("Storage:ServiceUrl", StorageUrl);
            host.UseSetting("Storage:Bucket", StorageBucket);
            host.UseSetting("Storage:AccessKey", "lalibela");
            host.UseSetting("Storage:SecretKey", "lalibela-rustfs-tests-only");
            host.UseSetting("Storage:PublicBaseUrl", $"{StorageUrl}/{StorageBucket}");
            host.UseSetting("Storage:CreateBucket", "true");
            host.ConfigureServices(services =>
            {
                services.AddSingleton(Email);
                services.AddSingleton(Push);
                services.AddSingleton<INotificationSender>(Email);
                services.AddSingleton<INotificationSender>(Push);
                services.AddSingleton<INotificationCatalog, TestEvents>();
                // Replace the host's own registration, and fail if it has none: the host must be able to build
                // every outbox handler by itself (it once didn't, and only the stand-in here hid it).
                if (!services.Any(d => d.ServiceType == typeof(IPageRevalidator)))
                    throw new InvalidOperationException("The API host registers no IPageRevalidator.");
                services.AddSingleton<IPageRevalidator>(Revalidator);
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
        await storage.DisposeAsync();
    }
}

[CollectionDefinition(Name)]
public sealed class ApiCollection : ICollectionFixture<ApiFixture>
{
    public const string Name = "api";
}

/// <summary>The tags each revalidation asked for, in order.</summary>
public sealed class RecordingRevalidator : IPageRevalidator
{
    private readonly System.Collections.Concurrent.ConcurrentQueue<string[]> calls = new();

    public IReadOnlyList<string[]> Calls => [.. calls];

    public Task RevalidateAsync(IReadOnlyCollection<string> tags, CancellationToken ct)
    {
        calls.Enqueue([.. tags]);
        return Task.CompletedTask;
    }
}
