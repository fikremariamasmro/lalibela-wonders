using System.Text.Json;
using LalibelaWonders.Modules.Media.Persistence;
using LalibelaWonders.Modules.Media.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Outbox;
using LalibelaWonders.Shared.Storage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using NetVips;

namespace LalibelaWonders.Modules.Media.Infrastructure;

/// <summary>The worker's half of an upload: makes and stores every variant, then marks the asset
/// ready. Safe to run twice: variant keys are fixed per revision, and a stale message is ignored.</summary>
internal sealed class VariantMaker(MediaDbContext db, IObjectStorage storage, TimeProvider clock, ILogger<VariantMaker> logger) : IOutboxHandler
{
    public sealed record Payload(Guid AssetId, int Revision);

    public string Type => MediaMessages.Uploaded;

    /// <summary>About 19 seconds an image: its own lane, so an import of hundreds never delays an email.</summary>
    public OutboxLane Lane => OutboxLane.Slow;

    public static string Serialize(Guid assetId, int revision) => JsonSerializer.Serialize(new Payload(assetId, revision), JsonSerializerOptions.Web);

    public async Task HandleAsync(OutboxMessage message, CancellationToken ct)
    {
        var payload = JsonSerializer.Deserialize<Payload>(message.Payload, JsonSerializerOptions.Web)
            ?? throw new InvalidOperationException("A media.asset.uploaded message without a payload.");
        var asset = await db.Assets.Include(a => a.Variants).FirstOrDefaultAsync(a => a.Id == payload.AssetId, ct);
        if (asset is null || asset.Revision != payload.Revision || asset.Status != MediaStatus.Processing) return; // superseded

        try
        {
            var original = await storage.GetAsync(asset.OriginalKey, ct);
            if (original is null)
            {
                await FailAsync(asset, "The stored original is missing; upload the image again.", ct);
                return;
            }
            ProcessedImage processed;
            try
            {
                processed = ImageProcessor.Process(original, asset.HasAlpha);
            }
            catch (VipsException e)
            {
                logger.LogWarning(e, "Media asset {AssetId} couldn't be processed", asset.Id);
                await FailAsync(asset, "The image couldn't be processed. Upload it again, exported as JPEG.", ct);
                return;
            }

            foreach (var v in processed.Variants)
                await storage.PutAsync(AssetViews.VariantKey(asset.Id, asset.Revision, v.Width, v.Extension), v.Bytes, v.ContentType, isPublic: true, ct);

            db.Variants.RemoveRange(asset.Variants);
            foreach (var v in processed.Variants)
                db.Variants.Add(new MediaVariant
                {
                    Id = Guid.CreateVersion7(), AssetId = asset.Id, Revision = asset.Revision, Format = v.Format, Width = v.Width, Height = v.Height,
                    Bytes = v.Bytes.Length, StorageKey = AssetViews.VariantKey(asset.Id, asset.Revision, v.Width, v.Extension),
                });
            asset.Status = MediaStatus.Ready;
            asset.Failure = null;
            asset.Color = processed.Color;
            asset.Placeholder = processed.Placeholder;
            asset.UpdatedAtUtc = clock.GetUtcNow();
            db.Audit(null, MediaAuditActions.Processed, "media_asset", asset.Id.ToString(),
                AuditEntries.Details(new { revision = asset.Revision, variants = processed.Variants.Count, bytes = processed.Variants.Sum(v => v.Bytes.Length) }));
            // A first upload isn't on any page yet; remade sizes have new addresses that pages must pick up.
            if (asset.Revision > 1) db.Stage(MediaMessages.Changed, MediaRevalidation.Serialize(asset.Id));
            await db.SaveChangesAsync(ct); // a concurrent edit throws here, and the outbox retries
        }
        catch (Exception e) when (e is not OperationCanceledException && message.Attempts >= OutboxDispatcher.MaxAttempts)
        {
            // The last try: say so on the asset rather than leaving it "processing" for ever.
            db.ChangeTracker.Clear();
            var fresh = await db.Assets.FirstAsync(a => a.Id == payload.AssetId, CancellationToken.None);
            await FailAsync(fresh, "Processing kept failing. Try Reprocess, or upload the image again.", CancellationToken.None);
            throw;
        }
    }

    private async Task FailAsync(MediaAsset asset, string reason, CancellationToken ct)
    {
        asset.Status = MediaStatus.Failed;
        asset.Failure = reason;
        asset.UpdatedAtUtc = clock.GetUtcNow();
        db.Audit(null, MediaAuditActions.Failed, "media_asset", asset.Id.ToString(), AuditEntries.Details(new { revision = asset.Revision, reason }));
        await db.SaveChangesAsync(ct);
    }
}
