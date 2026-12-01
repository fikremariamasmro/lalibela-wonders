namespace LalibelaWonders.Shared.Catalog;

/// <summary>A tour or destination as another module links to it: whether it is live, and its heading and current address
/// in each reviewed locale (only those a visitor can open).</summary>
public sealed record CatalogLink(
    string Type,
    Guid Id,
    bool Published,
    IReadOnlyDictionary<string, string> Headings,
    IReadOnlyDictionary<string, string> Slugs,
    Guid? CoverImageId);

/// <summary>Tours and destinations by id, implemented by Catalog, for modules that link to them (Content's guide pages).</summary>
public interface ICatalogLookup
{
    /// <summary>The tours and destinations among <paramref name="ids"/>; unknown ids are left out.</summary>
    Task<IReadOnlyDictionary<Guid, CatalogLink>> FindAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct);

    /// <summary>Whether a tour, destination or festival answers at <c>/{locale}/{type}s/{slug}</c> today (current or former address).</summary>
    Task<bool> HasAddressAsync(string type, string locale, string slug, CancellationToken ct);
}
