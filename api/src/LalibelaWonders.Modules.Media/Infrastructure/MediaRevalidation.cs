using System.Text.Json;
using LalibelaWonders.Shared.Outbox;
using LalibelaWonders.Shared.Revalidation;

namespace LalibelaWonders.Modules.Media.Infrastructure;

/// <summary>Carries out <c>media.asset.changed</c>. Media doesn't know which pages show an image, so every
/// public page carries the <c>images</c> tag; at this site's size, refreshing them all is cheap
/// (they are made again only when next visited).</summary>
internal sealed class MediaRevalidation(IPageRevalidator revalidator) : IOutboxHandler
{
    public string Type => MediaMessages.Changed;

    public static string Serialize(Guid assetId) => JsonSerializer.Serialize(new { assetId }, JsonSerializerOptions.Web);

    public Task HandleAsync(OutboxMessage message, CancellationToken ct) => revalidator.RevalidateAsync([PageTags.Images], ct);
}
