using LalibelaWonders.Modules.Catalog.Persistence;
using LalibelaWonders.Shared.Catalog;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Catalog.Infrastructure;

/// <summary>Catalog's side of <see cref="ICatalogLookup"/>: reads only, for other modules' links.</summary>
internal sealed class CatalogLookup(CatalogDbContext db) : ICatalogLookup
{
    public async Task<IReadOnlyDictionary<Guid, CatalogLink>> FindAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct)
    {
        if (ids.Count == 0) return new Dictionary<Guid, CatalogLink>();
        var tours = await db.Tours.AsNoTracking().Where(t => ids.Contains(t.Id))
            .Select(t => new { t.Id, t.Status, t.Translations, t.CoverImageId }).ToListAsync(ct);
        var places = await db.Destinations.AsNoTracking().Where(d => ids.Contains(d.Id))
            .Select(d => new { d.Id, d.Status, d.Translations, d.CoverImageId }).ToListAsync(ct);
        var slugs = await db.Slugs.AsNoTracking().Where(s => ids.Contains(s.EntityId) && s.IsCurrent).ToListAsync(ct);

        CatalogLink Link(string type, Guid id, string status, Dictionary<string, Persistence.Entities.Texts> translations, Guid? cover)
        {
            var reviewed = translations.Where(kv => kv.Value.Status == TranslationStatus.Reviewed && kv.Value.Heading is not null).ToDictionary(kv => kv.Key, kv => kv.Value.Heading!);
            var addresses = slugs.Where(s => s.EntityId == id && reviewed.ContainsKey(s.Locale)).ToDictionary(s => s.Locale, s => s.Value);
            return new CatalogLink(type, id, status == RecordStatus.Published, reviewed, addresses, cover);
        }
        var found = new Dictionary<Guid, CatalogLink>();
        foreach (var t in tours) found[t.Id] = Link(CatalogTypes.Tour, t.Id, t.Status, t.Translations, t.CoverImageId);
        foreach (var d in places) found[d.Id] = Link(CatalogTypes.Destination, d.Id, d.Status, d.Translations, d.CoverImageId);
        return found;
    }

    public async Task<CatalogTourPricing?> TourPricingAsync(Guid? id, string? slug, CancellationToken ct)
    {
        var tourId = id ?? (slug is null ? null : await db.Slugs.AsNoTracking()
            .Where(s => s.EntityType == CatalogTypes.Tour && s.Value == slug).OrderByDescending(s => s.IsCurrent).Select(s => (Guid?)s.EntityId).FirstOrDefaultAsync(ct));
        if (tourId is null) return null;
        var tour = await db.Tours.AsNoTracking().FirstOrDefaultAsync(t => t.Id == tourId, ct);
        if (tour is null) return null;
        var tiers = await db.PriceTiers.AsNoTracking().Where(p => p.TourId == tour.Id).OrderBy(p => p.MinTravellers).ToListAsync(ct);
        var english = await db.Slugs.AsNoTracking().Where(s => s.EntityId == tour.Id && s.IsCurrent && s.Locale == "en").Select(s => s.Value).FirstOrDefaultAsync(ct);
        var titles = tour.Translations.Where(kv => kv.Value.Title is not null).ToDictionary(kv => kv.Key, kv => kv.Value.Title!);
        return new CatalogTourPricing(tour.Id, tour.Code, titles, english, tour.Days, tour.PriceOnRequest,
            [.. tiers.Select(p => (p.MinTravellers, p.MaxTravellers, p.PriceCents))], tour.SingleSupplementCents, tour.DepositPercent, tour.Status == RecordStatus.Published);
    }

    public Task<bool> HasAddressAsync(string type, string locale, string slug, CancellationToken ct) =>
        db.Slugs.AsNoTracking().AnyAsync(s => s.EntityType == type && s.Locale == locale && s.Value == slug, ct);
}
