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

/// <summary>A tour as Bookings prices it: its code, titles in reviewed locales, length, price tiers per person (USD cents) and deposit.</summary>
public sealed record CatalogTourPricing(
    Guid Id, string Code, IReadOnlyDictionary<string, string> Titles, string? Slug, int Days, bool PriceOnRequest,
    IReadOnlyList<(int MinTravellers, int? MaxTravellers, int PriceCents)> Tiers, int? SingleSupplementCents, int? DepositPercent, bool Published)
{
    /// <summary>The per-person price for a party of <paramref name="travellers"/>, or null when there is no tier for it.</summary>
    public int? PriceFor(int travellers) =>
        Tiers.FirstOrDefault(t => travellers >= t.MinTravellers && (t.MaxTravellers is null || travellers <= t.MaxTravellers)) is { MinTravellers: > 0 } tier ? tier.PriceCents : null;
}

/// <summary>Tours and destinations by id, implemented by Catalog, for modules that link to them (Content's guide pages).</summary>
public interface ICatalogLookup
{
    /// <summary>The tours and destinations among <paramref name="ids"/>; unknown ids are left out.</summary>
    Task<IReadOnlyDictionary<Guid, CatalogLink>> FindAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct);

    /// <summary>Whether a tour, destination or festival answers at <c>/{locale}/{type}s/{slug}</c> today (current or former address).</summary>
    Task<bool> HasAddressAsync(string type, string locale, string slug, CancellationToken ct);

    /// <summary>A tour by id, or by its current English (or any locale's) address; null when there is none.</summary>
    Task<CatalogTourPricing?> TourPricingAsync(Guid? id, string? slug, CancellationToken ct);
}
