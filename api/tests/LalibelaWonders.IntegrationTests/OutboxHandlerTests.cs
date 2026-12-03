using LalibelaWonders.Shared.Outbox;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace LalibelaWonders.IntegrationTests;

/// <summary>The outbox gives each message type to exactly one handler: two modules handling the same type would stop the
/// worker (docs/architecture/system-architecture.md). Each module's integration event is per owner instead.</summary>
[Collection(ApiCollection.Name)]
public sealed class OutboxHandlerTests(ApiFixture api)
{
    [Fact]
    public async Task Every_outbox_message_type_has_one_handler()
    {
        await using var scope = api.Factory.Services.CreateAsyncScope();
        var duplicates = scope.ServiceProvider.GetServices<IOutboxHandler>().GroupBy(h => h.Type).Where(g => g.Count() > 1)
            .Select(g => $"{g.Key}: {string.Join(", ", g.Select(h => h.GetType().FullName))}").ToList();
        Assert.True(duplicates.Count == 0, string.Join("\n", duplicates));
    }
}
