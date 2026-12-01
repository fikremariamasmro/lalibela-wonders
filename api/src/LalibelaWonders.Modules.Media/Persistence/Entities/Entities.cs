namespace LalibelaWonders.Modules.Media.Persistence.Entities;

/// <summary>One image (docs/modules/media/domain-model.md).</summary>
public sealed class MediaAsset
{
    public Guid Id { get; set; }
    /// <summary>The business the image belongs to (<see cref="MediaScope"/>); set at upload.</summary>
    public string Scope { get; set; } = MediaScope.Travel;
    public string Status { get; set; } = MediaStatus.Processing;
    public string OriginalName { get; set; } = string.Empty;

    /// <summary>sha256 of the uploaded bytes, hex: the same file uploaded twice is one asset.</summary>
    public string ContentHash { get; set; } = string.Empty;
    public int Width { get; set; }
    public int Height { get; set; }
    public bool HasAlpha { get; set; }
    public string? Color { get; set; }
    public string? Placeholder { get; set; }
    public string? Credit { get; set; }
    public List<string> Tags { get; set; } = [];
    public int Revision { get; set; } = 1;
    public string? Failure { get; set; }
    public DateTimeOffset? ArchivedAtUtc { get; set; }
    public Guid? UploadedBy { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public uint Version { get; set; }

    public List<MediaVariant> Variants { get; set; } = [];
    public List<MediaText> Texts { get; set; } = [];

    /// <summary>The stripped original, private. One per asset: reprocessing reads it again.</summary>
    public string OriginalKey => $"originals/{Id}.{(HasAlpha ? "png" : "jpg")}";

    public string? Alt(string locale) => Texts.FirstOrDefault(t => t.Locale == locale)?.Alt;
}

public sealed class MediaVariant
{
    public Guid Id { get; set; }
    public Guid AssetId { get; set; }
    public int Revision { get; set; }
    public string Format { get; set; } = string.Empty;
    public int Width { get; set; }
    public int Height { get; set; }
    public int Bytes { get; set; }
    public string StorageKey { get; set; } = string.Empty;
}

public sealed class MediaText
{
    public Guid AssetId { get; set; }
    public string Locale { get; set; } = string.Empty;
    public string? Alt { get; set; }
    public string? Caption { get; set; }
}
