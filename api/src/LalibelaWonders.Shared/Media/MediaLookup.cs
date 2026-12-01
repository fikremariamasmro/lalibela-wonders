namespace LalibelaWonders.Shared.Media;

/// <summary>One stored size and format of an image, for a <c>&lt;picture&gt;</c> source.</summary>
public sealed record MediaSource(string Format, int Width, int Height, string Url);

/// <summary>What a page needs to show an image: its size (to reserve space), placeholder, texts
/// by locale, the sources of its ready revision (empty while it's processing), and the business it belongs to
/// (<c>travel</c>, <c>shop</c>, <c>news</c>): a module attaches only its own business's images.</summary>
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
    IReadOnlyList<MediaSource> Sources,
    string Scope = "travel");

/// <summary>Images by id, implemented by Media, for modules that attach them (Catalog, Content, Shop).
/// Archived images are included, so pages that already use one keep showing it.</summary>
public interface IMediaLookup
{
    Task<IReadOnlyDictionary<Guid, MediaImage>> FindAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct);
}
