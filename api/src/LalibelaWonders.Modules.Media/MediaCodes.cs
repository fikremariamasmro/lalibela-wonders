using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;

namespace LalibelaWonders.Modules.Media;

public static class MediaPermissionCodes
{
    public const string AssetView = "media.asset.view";
    public const string AssetManage = "media.asset.manage";
}

internal sealed class MediaPermissions : IPermissionCatalog
{
    public IEnumerable<PermissionDefinition> Permissions =>
    [
        new(MediaPermissionCodes.AssetView, "Browse the media library and pick images", false, Roles.Editor, Roles.ShopManager, Roles.BookingsManager),
        new(MediaPermissionCodes.AssetManage, "Upload images, edit their texts and tags, archive and reprocess them", false, Roles.Editor, Roles.ShopManager),
    ];
}

public static class MediaAuditActions
{
    public const string Uploaded = "media.asset.uploaded";
    public const string Updated = "media.asset.updated";
    public const string Archived = "media.asset.archived";
    public const string Restored = "media.asset.restored";
    public const string Reprocessed = "media.asset.reprocessed";
    public const string Processed = "media.asset.processed";
    public const string Failed = "media.asset.failed";
}

internal sealed class MediaAuditCatalog : IAuditActionCatalog
{
    public IEnumerable<AuditActionDefinition> Actions =>
    [
        new(MediaAuditActions.Uploaded, "Uploaded an image", AuditOutcome.Success),
        new(MediaAuditActions.Updated, "Changed an image's texts or tags", AuditOutcome.Change),
        new(MediaAuditActions.Archived, "Archived an image", AuditOutcome.Warning),
        new(MediaAuditActions.Restored, "Restored an archived image", AuditOutcome.Success),
        new(MediaAuditActions.Reprocessed, "Asked for an image's sizes to be made again", AuditOutcome.Change),
        new(MediaAuditActions.Processed, "Made an image's sizes and formats", AuditOutcome.Success),
        new(MediaAuditActions.Failed, "Couldn't process an image", AuditOutcome.Critical),
    ];
}

/// <summary>Outbox message types Media owns.</summary>
public static class MediaMessages
{
    /// <summary>An original is stored; the worker makes its variants. Payload: <c>{ assetId, revision }</c>.</summary>
    public const string Uploaded = "media.asset.uploaded";

    /// <summary>Pages showing the image are out of date: its texts changed, or its sizes were made again.
    /// Payload: <c>{ assetId }</c>. Revalidates the <c>images</c> tag (docs/standards/revalidation.md).</summary>
    public const string Changed = "media.asset.changed";
}

/// <summary>
/// Which business an image belongs to. Tours, shop and stories are separate businesses: each keeps and shows only its own
/// photos (docs/modules/media/domain-model.md). The engine (sizes, storage, alt text) is shared.
/// </summary>
public static class MediaScope
{
    public const string Travel = "travel";
    public const string Shop = "shop";
    public const string News = "news";

    public static readonly IReadOnlyList<string> All = [Travel, Shop, News];
}

public static class MediaStatus
{
    public const string Processing = "processing";
    public const string Ready = "ready";
    public const string Failed = "failed";

    public static readonly IReadOnlyList<string> All = [Processing, Ready, Failed];
}
