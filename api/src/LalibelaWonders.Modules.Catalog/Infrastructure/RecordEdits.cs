using System.Globalization;
using System.Text.RegularExpressions;
using LalibelaWonders.Modules.Catalog.Persistence.Entities;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Media;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Catalog.Infrastructure;

/// <summary>Rules every edit to a record follows, shared by the command handlers.</summary>
internal static partial class RecordEdits
{
    /// <summary>Refuses a change to an archived record or one made from a stale version.</summary>
    public static IResult? Guard(string type, ICatalogRecord record, string? version)
    {
        if (record.Status == RecordStatus.Archived) return ApiResults.Conflict($"This {type} is archived. Restore it before changing it.");
        if (!uint.TryParse(version, NumberStyles.None, CultureInfo.InvariantCulture, out var v)) return ApiResults.Validation("The version is missing.");
        return v != record.Version ? ApiResults.Conflict(CatalogStore.Stale(type)) : null;
    }

    /// <summary>A copy of the translations with one locale replaced; a locale left with nothing is dropped.</summary>
    public static Dictionary<string, Texts> With(Dictionary<string, Texts> translations, string locale, Texts texts)
    {
        var copy = new Dictionary<string, Texts>(translations);
        if (texts == new Texts()) copy.Remove(locale);
        else copy[locale] = texts;
        return copy;
    }

    /// <summary>Moves every reviewed locale back to draft: something was added that isn't translated yet.</summary>
    public static List<string> BackToDraft(ICatalogRecord record)
    {
        var moved = record.Translations.Where(kv => kv.Value.Status == TranslationStatus.Reviewed).Select(kv => kv.Key).ToList();
        if (moved.Count > 0)
            record.Translations = record.Translations.ToDictionary(kv => kv.Key, kv => moved.Contains(kv.Key) ? kv.Value with { Status = TranslationStatus.Draft } : kv.Value);
        return moved;
    }

    public static string? TourCodeProblem(string? code) =>
        code is not null && TourCode().IsMatch(code) ? null : "The tour code is 2 to 20 capital letters, digits and hyphens, like LAL-04.";

    public static string? FestivalCodeProblem(string? code) =>
        code is not null && code.Length <= 40 && SlugRules.Problem(code) is null ? null : "The festival code is lower-case letters, digits and hyphens, like timket.";

    public const int MaxGallery = 30;

    /// <summary>Checks a cover and gallery: every image exists in Media, none twice, at most <see cref="MaxGallery"/>.</summary>
    public static async Task CheckImagesAsync(IMediaLookup media, Guid? cover, IReadOnlyList<Guid> gallery, IEnumerable<Guid> more, Dictionary<string, string[]> errors, CancellationToken ct)
    {
        if (gallery.Count > MaxGallery) errors["galleryImageIds"] = [$"At most {MaxGallery} gallery images."];
        if (gallery.Distinct().Count() != gallery.Count) errors["galleryImageIds"] = ["An image appears twice in the gallery."];
        var wanted = gallery.Concat(more).Concat(cover is { } c ? [c] : []).Distinct().ToList();
        if (wanted.Count == 0) return;
        var found = await media.FindAsync(wanted, ct);
        if (cover is { } coverId && !found.ContainsKey(coverId)) errors["coverImageId"] = ["That image isn't in the media library."];
        if (gallery.Any(g => !found.ContainsKey(g))) errors["galleryImageIds"] = ["An image isn't in the media library."];
        if (more.Any(g => !found.ContainsKey(g))) errors["images"] = ["An image isn't in the media library."];
    }

    [GeneratedRegex("^[A-Z0-9][A-Z0-9-]{1,19}$")]
    private static partial Regex TourCode();
}

/// <summary>Saves a record's change and answers with the record as it now is; a stale or racing save is 409.</summary>
internal sealed class RecordSaver(CatalogStore store, CatalogViews views)
{
    public async Task<IResult> SaveAsync(string type, ICatalogRecord record, string message, CancellationToken ct)
    {
        try
        {
            await store.Db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return ApiResults.Conflict(CatalogStore.Stale(type));
        }
        catch (DbUpdateException)
        {
            return ApiResults.Conflict($"Someone else saved a conflicting change to this {type} at the same moment. Reload it and try again.");
        }
        store.Db.ChangeTracker.Clear();
        var fresh = await store.FindAsync(type, record.Id, tracking: false, ct);
        return ApiResults.Ok(await views.DetailAsync(type, fresh!, ct), message);
    }
}
