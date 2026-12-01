using System.Globalization;
using System.Security.Cryptography;
using LalibelaWonders.Modules.Media.Contracts;
using LalibelaWonders.Modules.Media.Infrastructure;
using LalibelaWonders.Modules.Media.Persistence;
using LalibelaWonders.Modules.Media.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Localization;
using LalibelaWonders.Shared.Storage;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Media.Commands;

/// <summary>Upload, describe, archive, restore and reprocess images (docs/modules/media/workflows.md).
/// Every one needs <see cref="MediaPermissionCodes.AssetManage"/>.</summary>
internal sealed class AssetCommandHandlers(MediaDbContext db, IObjectStorage storage, AssetViews views, TimeProvider clock)
{
    private const string Entity = "media_asset";

    public async Task<IResult> UploadAsync(Caller caller, IFormFile? file, string? credit, string? tags, string? alt, string? scope, CancellationToken ct)
    {
        if (!caller.HasPermission(MediaPermissionCodes.AssetManage)) return ApiResults.Forbidden();
        if (scope is null || !MediaScope.All.Contains(scope)) return ApiResults.Validation("Say which business the image is for: travel, shop or news.");
        if (file is null || file.Length == 0) return ApiResults.Validation("Choose an image to upload.");
        if (file.Length > ImageProcessor.MaxBytes) return ApiResults.TooLarge($"That file is over {ImageProcessor.MaxBytes / 1024 / 1024} MB. Make it smaller and try again.");

        byte[] bytes;
        using (var buffer = new MemoryStream((int)file.Length))
        {
            await file.CopyToAsync(buffer, ct);
            bytes = buffer.ToArray();
        }
        var hash = Convert.ToHexStringLower(SHA256.HashData(bytes));
        var existing = await Load(db.Assets.Where(a => a.Scope == scope && a.ContentHash == hash)).FirstOrDefaultAsync(ct);
        if (existing is not null) return ApiResults.Ok(views.Full(existing, duplicate: true), "That image is already in the library.");

        switch (ImageProcessor.Sniff(bytes))
        {
            case ImageKind.Heic: return ApiResults.UnsupportedMediaType("HEIC photos can't be uploaded here. Export it as JPEG first, or upload it from your phone's photo picker.");
            case ImageKind.Gif: return ApiResults.UnsupportedMediaType("Animated images can't be used. Upload a still photo.");
            case ImageKind.Svg: return ApiResults.UnsupportedMediaType("SVG files can't be uploaded as photos.");
            case ImageKind.Unknown: return ApiResults.UnsupportedMediaType("Upload a JPEG, PNG, WebP or AVIF image.");
        }

        var (tagList, tagProblem) = AssetViews.Tags(tags?.Split(',', StringSplitOptions.RemoveEmptyEntries));
        if (tagProblem is not null) return ApiResults.Validation(tagProblem);
        if (credit?.Trim().Length > AssetViews.MaxCredit) return ApiResults.Validation($"The credit is limited to {AssetViews.MaxCredit} characters.");
        if (alt?.Trim().Length > AssetViews.MaxAlt) return ApiResults.Validation($"Alt text is limited to {AssetViews.MaxAlt} characters.");

        PreparedImage prepared;
        try
        {
            prepared = ImageProcessor.Prepare(bytes);
        }
        catch (ImageRefusedException e)
        {
            return ApiResults.Validation(e.Message);
        }

        var now = clock.GetUtcNow();
        var asset = new MediaAsset
        {
            Id = Guid.CreateVersion7(), Scope = scope, Status = MediaStatus.Processing, OriginalName = AssetViews.SafeName(file.FileName), ContentHash = hash,
            Width = prepared.Width, Height = prepared.Height, HasAlpha = prepared.HasAlpha, Credit = Blank(credit), Tags = tagList,
            UploadedBy = caller.UserId, CreatedAtUtc = now, UpdatedAtUtc = now,
        };
        if (Blank(alt) is { } english) asset.Texts.Add(new MediaText { AssetId = asset.Id, Locale = Locales.Default, Alt = english });

        await storage.PutAsync(asset.OriginalKey, prepared.Bytes, prepared.ContentType, isPublic: false, ct);
        db.Assets.Add(asset);
        db.Audit(caller.UserId, MediaAuditActions.Uploaded, Entity, asset.Id.ToString(),
            AuditEntries.Details(new { name = asset.OriginalName, asset.Scope, asset.Width, asset.Height, bytes = bytes.Length }));
        db.Stage(MediaMessages.Uploaded, VariantMaker.Serialize(asset.Id, asset.Revision));
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            // The same file uploaded twice at once: the other request won.
            db.ChangeTracker.Clear();
            var winner = await Load(db.Assets.Where(a => a.ContentHash == hash)).FirstOrDefaultAsync(ct);
            if (winner is null) throw;
            return ApiResults.Ok(views.Full(winner, duplicate: true), "That image is already in the library.");
        }
        return ApiResults.Created(views.Full(asset), "Uploaded. Its sizes are being made.");
    }

    public async Task<IResult> UpdateAsync(Caller caller, Guid id, UpdateAssetRequest request, CancellationToken ct)
    {
        if (!caller.HasPermission(MediaPermissionCodes.AssetManage)) return ApiResults.Forbidden();
        var asset = await Load(db.Assets.Where(a => a.Id == id)).FirstOrDefaultAsync(ct);
        if (asset is null) return ApiResults.NotFound("That image doesn't exist.");
        if (!uint.TryParse(request.Version, NumberStyles.None, CultureInfo.InvariantCulture, out var version)) return ApiResults.Validation("The version is missing.");
        if (version != asset.Version) return ApiResults.Conflict("Someone else changed this image. Reload it and make your change again.");

        var errors = new Dictionary<string, string[]>();
        var texts = request.Texts ?? [];
        foreach (var t in texts)
        {
            if (!Locales.IsLaunch(t.Locale)) errors[$"texts.{t.Locale}"] = [$"Texts are written in {string.Join(", ", Locales.Launch)}."];
            else if (t.Alt?.Trim().Length > AssetViews.MaxAlt) errors[$"texts.{t.Locale}.alt"] = [$"Alt text is limited to {AssetViews.MaxAlt} characters."];
            else if (t.Caption?.Trim().Length > AssetViews.MaxCaption) errors[$"texts.{t.Locale}.caption"] = [$"Captions are limited to {AssetViews.MaxCaption} characters."];
        }
        if (texts.GroupBy(t => t.Locale).Any(g => g.Count() > 1)) errors["texts"] = ["Each language appears once."];
        if (request.Credit?.Trim().Length > AssetViews.MaxCredit) errors["credit"] = [$"The credit is limited to {AssetViews.MaxCredit} characters."];
        var (tags, tagProblem) = AssetViews.Tags(request.Tags);
        if (tagProblem is not null) errors["tags"] = [tagProblem];
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);

        var changedLocales = new List<string>();
        foreach (var t in texts)
        {
            var row = asset.Texts.FirstOrDefault(x => x.Locale == t.Locale);
            var (newAlt, newCaption) = (Blank(t.Alt), Blank(t.Caption));
            if (row?.Alt == newAlt && row?.Caption == newCaption) continue;
            changedLocales.Add(t.Locale!);
            if (newAlt is null && newCaption is null)
            {
                if (row is not null) asset.Texts.Remove(row);
            }
            else if (row is null) asset.Texts.Add(new MediaText { AssetId = asset.Id, Locale = t.Locale!, Alt = newAlt, Caption = newCaption });
            else (row.Alt, row.Caption) = (newAlt, newCaption);
        }
        var fields = new List<string>();
        if (Blank(request.Credit) != asset.Credit) { asset.Credit = Blank(request.Credit); fields.Add("credit"); }
        if (request.Tags is not null && !tags.SequenceEqual(asset.Tags)) { asset.Tags = tags; fields.Add("tags"); }
        if (changedLocales.Count == 0 && fields.Count == 0) return ApiResults.Ok(views.Full(asset), "No changes.");

        asset.UpdatedAtUtc = clock.GetUtcNow();
        db.Audit(caller.UserId, MediaAuditActions.Updated, Entity, asset.Id.ToString(), AuditEntries.Details(new { texts = changedLocales, fields }));
        if (changedLocales.Count > 0 || fields.Contains("credit")) db.Stage(MediaMessages.Changed, MediaRevalidation.Serialize(asset.Id));
        return await SaveAsync(asset, "Saved.", ct);
    }

    public Task<IResult> ArchiveAsync(Caller caller, Guid id, CancellationToken ct) => SetArchivedAsync(caller, id, archived: true, ct);

    public Task<IResult> RestoreAsync(Caller caller, Guid id, CancellationToken ct) => SetArchivedAsync(caller, id, archived: false, ct);

    public async Task<IResult> ReprocessAsync(Caller caller, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(MediaPermissionCodes.AssetManage)) return ApiResults.Forbidden();
        var asset = await Load(db.Assets.Where(a => a.Id == id)).FirstOrDefaultAsync(ct);
        if (asset is null) return ApiResults.NotFound("That image doesn't exist.");
        if (asset.Status == MediaStatus.Processing) return ApiResults.Conflict("This image is already being processed.");
        asset.Revision++;
        asset.Status = MediaStatus.Processing;
        asset.Failure = null;
        asset.UpdatedAtUtc = clock.GetUtcNow();
        db.Audit(caller.UserId, MediaAuditActions.Reprocessed, Entity, asset.Id.ToString(), AuditEntries.Details(new { revision = asset.Revision }));
        db.Stage(MediaMessages.Uploaded, VariantMaker.Serialize(asset.Id, asset.Revision));
        return await SaveAsync(asset, "Its sizes are being made again.", ct);
    }

    private async Task<IResult> SetArchivedAsync(Caller caller, Guid id, bool archived, CancellationToken ct)
    {
        if (!caller.HasPermission(MediaPermissionCodes.AssetManage)) return ApiResults.Forbidden();
        var asset = await Load(db.Assets.Where(a => a.Id == id)).FirstOrDefaultAsync(ct);
        if (asset is null) return ApiResults.NotFound("That image doesn't exist.");
        if ((asset.ArchivedAtUtc is not null) == archived) return ApiResults.Ok(views.Full(asset), archived ? "Already archived." : "Already in the library.");
        var now = clock.GetUtcNow();
        asset.ArchivedAtUtc = archived ? now : null;
        asset.UpdatedAtUtc = now;
        db.Audit(caller.UserId, archived ? MediaAuditActions.Archived : MediaAuditActions.Restored, Entity, asset.Id.ToString());
        return await SaveAsync(asset, archived ? "Archived. Pages that use it keep showing it." : "Restored to the library.", ct);
    }

    private async Task<IResult> SaveAsync(MediaAsset asset, string message, CancellationToken ct)
    {
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return ApiResults.Conflict("Someone else changed this image. Reload it and make your change again.");
        }
        return ApiResults.Ok(views.Full(asset), message);
    }

    private static IQueryable<MediaAsset> Load(IQueryable<MediaAsset> query) => query.AsSplitQuery().Include(a => a.Texts).Include(a => a.Variants);

    private static string? Blank(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
