using System.Text.RegularExpressions;
using LalibelaWonders.Modules.Media.Contracts;
using LalibelaWonders.Modules.Media.Persistence.Entities;
using LalibelaWonders.Shared.Localization;
using LalibelaWonders.Shared.Storage;

namespace LalibelaWonders.Modules.Media.Infrastructure;

/// <summary>Assets as the API shows them, and the rules for what editors may write on them.</summary>
internal sealed partial class AssetViews(IObjectStorage storage)
{
    public const int MaxAlt = 250, MaxCaption = 500, MaxCredit = 200, MaxTags = 20, MaxTag = 50;

    public static string VariantKey(Guid assetId, int revision, int width, string extension) => $"v/{assetId}/{revision}/{width}.{extension}";

    public IEnumerable<MediaVariant> Current(MediaAsset a) =>
        a.Status == MediaStatus.Ready ? a.Variants.Where(v => v.Revision == a.Revision) : [];

    public string? Preview(MediaAsset a)
    {
        var webp = Current(a).Where(v => v.Format == "webp").OrderBy(v => Math.Abs(v.Width - 640)).FirstOrDefault();
        return webp is null ? null : storage.PublicUrl(webp.StorageKey);
    }

    public static bool NeedsAlt(MediaAsset a) => string.IsNullOrWhiteSpace(a.Alt(Locales.Default));

    public MediaAssetResponse Full(MediaAsset a, bool duplicate = false) => new(
        a.Id, a.Status, a.OriginalName, a.Width, a.Height, a.HasAlpha, a.Color, a.Placeholder, a.Credit, a.Tags,
        [.. a.Texts.OrderBy(t => Locales.Launch.ToList().IndexOf(t.Locale)).Select(t => new MediaTextDto(t.Locale, t.Alt, t.Caption))],
        NeedsAlt(a), a.ArchivedAtUtc is not null, a.Revision, a.Version.ToString(System.Globalization.CultureInfo.InvariantCulture), Preview(a),
        [.. Current(a).OrderBy(v => v.Format).ThenBy(v => v.Width).Select(v => new MediaVariantDto(v.Format, v.Width, v.Height, storage.PublicUrl(v.StorageKey)))],
        a.Failure, a.CreatedAtUtc, a.UpdatedAtUtc, a.Scope, duplicate);

    public MediaAssetSummary Summary(MediaAsset a) => new(
        a.Id, a.Status, a.OriginalName, a.Width, a.Height, a.Color, a.Placeholder, Preview(a), a.Alt(Locales.Default),
        NeedsAlt(a), a.ArchivedAtUtc is not null, a.Tags, a.CreatedAtUtc, a.Scope);

    /// <summary>Lower-cased, de-duplicated tags, or the problem with them.</summary>
    public static (List<string> Tags, string? Problem) Tags(IEnumerable<string>? raw)
    {
        var tags = (raw ?? []).Select(t => t.Trim().ToLowerInvariant()).Where(t => t.Length > 0).Distinct(StringComparer.Ordinal).ToList();
        if (tags.Count > MaxTags) return (tags, $"At most {MaxTags} tags.");
        var bad = tags.FirstOrDefault(t => t.Length > MaxTag || !TagFormat().IsMatch(t));
        return bad is null ? (tags, null) : (tags, $"The tag \"{(bad.Length > MaxTag ? bad[..MaxTag] : bad)}\" may use only a-z, 0-9 and hyphens, up to {MaxTag} characters.");
    }

    /// <summary>A file name safe to show: no path, no control characters, at most 255 characters.</summary>
    public static string SafeName(string? name)
    {
        var file = Path.GetFileName(name ?? "") ?? "";
        file = new string([.. file.Where(c => !char.IsControl(c))]).Trim();
        if (file.Length == 0) file = "image";
        return file.Length > 255 ? file[^255..] : file;
    }

    [GeneratedRegex("^[a-z0-9]+(-[a-z0-9]+)*$")]
    private static partial Regex TagFormat();
}
