using System.Text.Json;
using LalibelaWonders.Shared.Outbox;
using LalibelaWonders.Shared.Revalidation;

namespace LalibelaWonders.Modules.Content.Infrastructure;

/// <summary>Carries out <c>content.changed</c>: tells the public apps which cache tags changed (docs/standards/revalidation.md).</summary>
internal sealed class ContentRevalidation(IPageRevalidator revalidator) : IOutboxHandler
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public string Type => ContentMessages.Changed;

    public Task HandleAsync(OutboxMessage message, CancellationToken ct)
    {
        var payload = JsonSerializer.Deserialize<Payload>(message.Payload, Json);
        return revalidator.RevalidateAsync(payload?.Tags ?? [], ct);
    }

    private sealed record Payload(string? Site, List<string>? Tags);
}
