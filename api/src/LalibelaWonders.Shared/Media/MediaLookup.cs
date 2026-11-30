namespace LalibelaWonders.Shared.Media;

/// <summary>One stored size and format of an image, for a <c>&lt;picture&gt;</c> source.</summary>
public sealed record MediaSource(string Format, int Width, int Height, string Url);

/// <summary>What a page needs to show an image: its size (to reserve space), placeholder, texts
/// by locale, and the sources of its ready revision (empty while it's processing).</summary>
public sealed record MediaImage(
    Guid Id,
    int Width,
    int Height,
    string? Color,
    string? Placeholder,
    IReadOnlyDictionary<string, string> Alt,
    IReadOnlyDictionary<string, string> Caption,
    string? Credit,
    bool HasAlt,
    IReadOnlyList<MediaSource> Sources);

/// <summary>Images by id, implemented by Media, for modules that attach them (Catalog, Content, Shop).
/// Archived images are included, so pages that already use one keep showing it.</summary>
public interface IMediaLookup
{
    Task<IReadOnlyDictionary<Guid, MediaImage>> FindAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct);
}
