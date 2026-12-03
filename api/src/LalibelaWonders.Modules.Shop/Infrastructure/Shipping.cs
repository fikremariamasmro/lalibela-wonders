using LalibelaWonders.Modules.Shop.Contracts;
using LalibelaWonders.Modules.Shop.Persistence;
using LalibelaWonders.Modules.Shop.Persistence.Entities;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Shop.Infrastructure;

/// <summary>What sending a parcel costs: the zone for the country (its own, or the "*" zone for the rest of the world),
/// then per method the cheapest rate whose weight band takes the parcel (docs/modules/shop/domain-model.md).</summary>
internal sealed class Shipping(ShopDbContext db)
{
    /// <summary>Added to the pieces' weight for the box and padding.</summary>
    public const int PackingGrams = 300;

    public async Task<IReadOnlyList<ShippingOption>> OptionsAsync(string country, int weightGrams, CancellationToken ct)
    {
        var zones = await db.Zones.AsNoTracking().Include(z => z.Rates).Where(z => z.Active).ToListAsync(ct);
        var zone = zones.FirstOrDefault(z => z.Countries.Contains(country)) ?? zones.FirstOrDefault(z => z.Countries.Contains("*"));
        if (zone is null) return [];
        return [.. zone.Rates.Where(r => r.MaxWeightGrams >= weightGrams).GroupBy(r => r.Method)
            .Select(g => g.OrderBy(r => r.MaxWeightGrams).First())
            .OrderBy(r => r.PriceCents)
            .Select(r => new ShippingOption(r.Method, r.PriceCents, r.DaysMin, r.DaysMax))];
    }

    /// <summary>The countries some active zone delivers to ("*" when every country is covered).</summary>
    public async Task<IReadOnlyList<string>> CountriesAsync(CancellationToken ct) =>
        [.. (await db.Zones.AsNoTracking().Where(z => z.Active && z.Rates.Any()).Select(z => z.Countries).ToListAsync(ct)).SelectMany(c => c).Distinct().Order()];

    public static int Weight(IEnumerable<(Variant Variant, int Quantity)> lines) => lines.Sum(l => l.Variant.WeightGrams * l.Quantity) + PackingGrams;
}
