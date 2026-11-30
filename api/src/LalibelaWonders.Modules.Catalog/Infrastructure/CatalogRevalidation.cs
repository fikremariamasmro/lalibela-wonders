using System.Text.Json;
using LalibelaWonders.Shared.Outbox;
using LalibelaWonders.Shared.Revalidation;

namespace LalibelaWonders.Modules.Catalog.Infrastructure;

/// <summary>Carries out <c>catalog.changed</c>: tells the public apps which cache tags changed (docs/standards/revalidation.md).</summary>
internal sealed class CatalogRevalidation(IPageRevalidator revalidator) : IOutboxHandler
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public string Type => CatalogMessages.Changed;

    public Task HandleAsync(OutboxMessage message, CancellationToken ct)
    {
        var payload = JsonSerializer.Deserialize<Payload>(message.Payload, Json);
        return revalidator.RevalidateAsync(payload?.Tags ?? [], ct);
    }

    private sealed record Payload(string? EntityType, Guid? EntityId, List<string>? Tags);
}
