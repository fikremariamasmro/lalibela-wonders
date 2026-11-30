using LalibelaWonders.Modules.Catalog.Persistence;
using LalibelaWonders.Modules.Catalog.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Catalog.Infrastructure;

/// <summary>Loading records with what they own, their addresses, and the change message for revalidation.</summary>
internal sealed class CatalogStore(CatalogDbContext db, TimeProvider clock)
{
    public CatalogDbContext Db => db;

    public DateOnly Today => DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);

    public static IQueryable<Tour> WithParts(IQueryable<Tour> q) => q.AsSplitQuery()
        .Include(t => t.Destinations).Include(t => t.Festivals).Include(t => t.Itinerary).Include(t => t.Faqs).Include(t => t.PriceTiers);

    public static IQueryable<Destination> WithParts(IQueryable<Destination> q) => q.AsSplitQuery().Include(d => d.Attractions);

    public static IQueryable<Festival> WithParts(IQueryable<Festival> q) => q.AsSplitQuery().Include(f => f.DateOverrides);

    public async Task<ICatalogRecord?> FindAsync(string type, Guid id, bool tracking, CancellationToken ct) => type switch
    {
        CatalogTypes.Tour => await WithParts(tracking ? db.Tours : db.Tours.AsNoTracking()).FirstOrDefaultAsync(t => t.Id == id, ct),
        CatalogTypes.Destination => await WithParts(tracking ? db.Destinations : db.Destinations.AsNoTracking()).FirstOrDefaultAsync(d => d.Id == id, ct),
        CatalogTypes.Festival => await WithParts(tracking ? db.Festivals : db.Festivals.AsNoTracking()).FirstOrDefaultAsync(f => f.Id == id, ct),
        _ => null,
    };

    public static string NotFound(string type) => $"That {type} doesn't exist.";

    public static string Stale(string type) => $"Someone else changed this {type}. Reload it and make your change again.";

    // ---- Slugs ---------------------------------------------------------------------------------

    public Task<List<Slug>> SlugsAsync(string type, IReadOnlyCollection<Guid> ids, CancellationToken ct) =>
        db.Slugs.AsNoTracking().Where(s => s.EntityType == type && ids.Contains(s.EntityId)).OrderByDescending(s => s.CreatedAtUtc).ToListAsync(ct);

    /// <summary>A free address for <paramref name="text"/>: the folded text, or it with -2, -3… appended.</summary>
    public async Task<string> FreeSlugAsync(string type, string locale, string? text, Guid? owner, CancellationToken ct)
    {
        var stem = SlugRules.From(text);
        if (SlugRules.Reserved.Contains(stem)) stem += "-1";
        var taken = await db.Slugs.AsNoTracking()
            .Where(s => s.EntityType == type && s.Locale == locale && (s.Value == stem || s.Value.StartsWith(stem + "-")) && s.EntityId != owner)
            .Select(s => s.Value).ToListAsync(ct);
        if (!taken.Contains(stem)) return stem;
        for (var n = 2; ; n++)
            if (!taken.Contains($"{stem}-{n}")) return $"{stem}-{n}";
    }

    /// <summary>Makes <paramref name="value"/> the record's address in the locale. A published record keeps
    /// its old address as a former one, so it redirects; a never-published one just changes. Returns the
    /// problem, or the previous address when it changed.</summary>
    public async Task<(string? Problem, string? Previous, bool Changed)> SetSlugAsync(Guid? actor, string type, ICatalogRecord record, string locale, string value, CancellationToken ct)
    {
        if (SlugRules.Problem(value) is { } problem) return (problem, null, false);
        var rows = await db.Slugs.Where(s => s.EntityType == type && s.Locale == locale && (s.EntityId == record.Id || s.Value == value)).ToListAsync(ct);
        if (rows.Any(s => s.Value == value && s.EntityId != record.Id))
            return ($"Another {type} uses or used the address \"{value}\". Choose another.", null, false);
        var current = rows.FirstOrDefault(s => s.EntityId == record.Id && s.IsCurrent);
        if (current?.Value == value) return (null, null, false);

        // A former address taken back becomes a new row, so every change is a delete or update before an
        // insert, which EF orders correctly around the unique indexes.
        if (rows.FirstOrDefault(s => s.EntityId == record.Id && s.Value == value) is { } former) db.Slugs.Remove(former);
        if (current is not null)
        {
            if (record.PublishedAtUtc is null) db.Slugs.Remove(current);
            else current.IsCurrent = false;
        }
        db.Slugs.Add(new Slug { Id = Guid.CreateVersion7(), EntityType = type, EntityId = record.Id, Locale = locale, Value = value, IsCurrent = true, CreatedAtUtc = clock.GetUtcNow() });
        if (current is not null && record.PublishedAtUtc is not null)
            db.Audit(actor, CatalogAuditActions.SlugChanged, CatalogTypes.AuditEntity(type), record.Id.ToString(), AuditEntries.Details(new { locale, from = current.Value, to = value }));
        return (null, current?.Value, true);
    }

    // ---- Revalidation ----------------------------------------------------------------------------

    /// <summary>Stages <c>catalog.changed</c> with the record's cache tags (docs/modules/catalog/workflows.md#revalidation).</summary>
    public void Changed(string type, Guid id, params string[] extraTags)
    {
        var tags = new List<string> { $"{type}:{id}", CatalogTypes.Plural(type), "sitemap" };
        tags.AddRange(extraTags);
        db.Stage(CatalogMessages.Changed, AuditEntries.Details(new { entityType = type, entityId = id, tags = tags.Distinct().ToList() }));
    }
}
