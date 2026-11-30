namespace LalibelaWonders.Modules.Media.Contracts;

public sealed record MediaTextDto(string Locale, string? Alt, string? Caption);
public sealed record MediaVariantDto(string Format, int Width, int Height, string Url);

public sealed record MediaAssetResponse(
    Guid Id, string Status, string OriginalName, int Width, int Height, bool HasAlpha, string? Color, string? Placeholder,
    string? Credit, IReadOnlyList<string> Tags, IReadOnlyList<MediaTextDto> Texts, bool NeedsAlt, bool Archived, int Revision,
    string Version, string? Preview, IReadOnlyList<MediaVariantDto> Variants, string? Failure, DateTimeOffset CreatedAtUtc, DateTimeOffset UpdatedAtUtc,
    bool Duplicate = false);

public sealed record MediaAssetSummary(
    Guid Id, string Status, string OriginalName, int Width, int Height, string? Color, string? Placeholder, string? Preview,
    string? Alt, bool NeedsAlt, bool Archived, IReadOnlyList<string> Tags, DateTimeOffset CreatedAtUtc);

public sealed record MediaPageResponse(IReadOnlyList<MediaAssetSummary> Items, string? NextCursor);
public sealed record MediaTagCount(string Tag, int Count);

public sealed record UpdateAssetRequest(IReadOnlyList<MediaTextDto>? Texts, string? Credit, IReadOnlyList<string>? Tags, string? Version);
