using System.Text.Json;
using LalibelaWonders.Shared.Outbox;
using LalibelaWonders.Shared.Revalidation;

namespace LalibelaWonders.Modules.Shop.Infrastructure;

/// <summary>Carries out <c>shop.changed</c>: the shop site refreshes the pages with those cache tags (docs/standards/revalidation.md).</summary>
internal sealed class ShopRevalidation(IPageRevalidator revalidator) : IOutboxHandler
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    public string Type => ShopMessages.Changed;

    public Task HandleAsync(OutboxMessage message, CancellationToken ct) =>
        revalidator.RevalidateAsync([.. (JsonSerializer.Deserialize<Payload>(message.Payload, Json)?.Tags ?? []).Select(t => $"shop:{t}")], ct);

    private sealed record Payload(List<string>? Tags);
}
