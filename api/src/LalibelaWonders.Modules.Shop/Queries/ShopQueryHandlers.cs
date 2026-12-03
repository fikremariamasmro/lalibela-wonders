using LalibelaWonders.Modules.Shop.Contracts;
using LalibelaWonders.Modules.Shop.Infrastructure;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Catalog;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Localization;
using LalibelaWonders.Shared.Media;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Shop.Queries;

/// <summary>The shop's catalogue and shipping for the admin. Need <see cref="ShopPermissionCodes.View"/>.</summary>
internal sealed class ShopQueryHandlers(ShopStore store, ShopViews views, ICatalogLookup catalog, IStaffNames names, IMediaLookup media)
{
    public async Task<IResult> CategoriesAsync(Caller caller, CancellationToken ct)
    {
        if (!caller.HasPermission(ShopPermissionCodes.View)) return ApiResults.Forbidden();
        var rows = await store.Db.Categories.AsNoTracking().OrderBy(c => c.SortOrder).ThenBy(c => c.Code).ToListAsync(ct);
        var counts = await store.Db.Products.AsNoTracking().Where(p => p.CategoryId != null && p.Status != ProductStatus.Archived)
            .GroupBy(p => p.CategoryId!.Value).Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.Count, ct);
        var slugs = await views.SlugsAsync("category", [.. rows.Select(c => c.Id)], ct);
        var images = await media.FindAsync([.. rows.Select(c => c.CoverImageId).OfType<Guid>()], ct);
        return ApiResults.Ok(rows.Select(c => new CategoryDto(c.Id, c.Code, c.CoverImageId, c.CoverImageId is { } i ? images.GetValueOrDefault(i) : null, c.SortOrder, c.Active, ShopViews.Texts(c.Id, c.Translations, slugs),
            counts.GetValueOrDefault(c.Id), ShopViews.V(c.Version))).ToList());
    }

    public async Task<IResult> ArtisansAsync(Caller caller, CancellationToken ct)
    {
        if (!caller.HasPermission(ShopPermissionCodes.View)) return ApiResults.Forbidden();
        var rows = await store.Db.Artisans.AsNoTracking().OrderBy(a => a.SortOrder).ThenBy(a => a.Name).ToListAsync(ct);
        var counts = await store.Db.Products.AsNoTracking().Where(p => p.ArtisanId != null && p.Status != ProductStatus.Archived)
            .GroupBy(p => p.ArtisanId!.Value).Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.Count, ct);
        var places = await catalog.FindAsync([.. rows.Select(a => a.DestinationId).OfType<Guid>().Distinct()], ct);
        var photos = await media.FindAsync([.. rows.Select(a => a.PhotoId).OfType<Guid>()], ct);
        return ApiResults.Ok(rows.Select(a => new ArtisanDto(a.Id, a.Name, a.DestinationId,
            a.DestinationId is { } d && places.TryGetValue(d, out var p) ? p.Headings.GetValueOrDefault(Locales.Default) : null, a.PhotoId, a.PhotoId is { } ph ? photos.GetValueOrDefault(ph) : null, a.SortOrder, a.Active,
            Locales.Launch.ToDictionary(l => l, l => a.Translations.GetValueOrDefault(l)?.Story), counts.GetValueOrDefault(a.Id), ShopViews.V(a.Version))).ToList());
    }

    public async Task<IResult> ProductsAsync(Caller caller, CancellationToken ct)
    {
        if (!caller.HasPermission(ShopPermissionCodes.View)) return ApiResults.Forbidden();
        var rows = await store.Db.Products.AsNoTracking().Include(p => p.Variants).OrderBy(p => p.SortOrder).ThenBy(p => p.Code).ToListAsync(ct);
        var categories = await store.Db.Categories.AsNoTracking().ToDictionaryAsync(c => c.Id, c => c.Translations.GetValueOrDefault(Locales.Default)?.Name ?? c.Code, ct);
        var covers = await media.FindAsync([.. rows.Select(p => p.CoverImageId).OfType<Guid>()], ct);
        return ApiResults.Ok(rows.Select(p => new ProductSummary(p.Id, p.Code, p.Translations.GetValueOrDefault(Locales.Default)?.Title, p.Status, p.CategoryId,
            p.CategoryId is { } c ? categories.GetValueOrDefault(c) : null, p.CoverImageId, ShopViews.Preview(p.CoverImageId is { } ci ? covers.GetValueOrDefault(ci) : null),
            p.Variants.Where(v => v.Active).Select(v => (int?)v.PriceCents).Min(), p.Variants.Where(v => v.Active).Sum(v => v.OnHand - v.Reserved),
            p.Variants.Count(v => v.Active), ShopViews.LocaleStates(p.Translations), p.Featured, p.SortOrder, p.UpdatedAtUtc)).ToList());
    }

    public async Task<IResult> ProductAsync(Caller caller, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(ShopPermissionCodes.View)) return ApiResults.Forbidden();
        var p = await store.FindProductAsync(id, tracking: false, ct);
        return p is null ? ApiResults.NotFound("No such product.") : ApiResults.Ok(await views.ProductAsync(p, ct));
    }

    /// <summary>A product's stock history, newest first.</summary>
    public async Task<IResult> StockAsync(Caller caller, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(ShopPermissionCodes.View)) return ApiResults.Forbidden();
        var variants = await store.Db.Variants.AsNoTracking().Where(v => v.ProductId == id).ToDictionaryAsync(v => v.Id, v => v.Sku, ct);
        var ids = variants.Keys.ToList();
        var rows = await store.Db.StockMovements.AsNoTracking().Where(m => ids.Contains(m.VariantId)).OrderByDescending(m => m.AtUtc).Take(200).ToListAsync(ct);
        var orderIds = rows.Select(m => m.OrderId).OfType<Guid>().Distinct().ToList();
        var refs = await store.Db.Orders.AsNoTracking().Where(o => orderIds.Contains(o.Id)).ToDictionaryAsync(o => o.Id, o => o.Reference, ct);
        var people = await names.FindAsync([.. rows.Select(m => m.By).OfType<Guid>().Distinct()], ct);
        return ApiResults.Ok(rows.Select(m => new StockMovementDto(m.Id, m.VariantId, variants.GetValueOrDefault(m.VariantId) ?? "", m.Change, m.Reason,
            m.OrderId is { } o ? refs.GetValueOrDefault(o) : null, m.Note, m.By is { } b ? people.GetValueOrDefault(b)?.Name : null, m.AtUtc)).ToList());
    }

    public async Task<IResult> ShippingAsync(Caller caller, CancellationToken ct)
    {
        if (!caller.HasPermission(ShopPermissionCodes.View)) return ApiResults.Forbidden();
        var zones = await store.Db.Zones.AsNoTracking().Include(z => z.Rates).OrderBy(z => z.SortOrder).ToListAsync(ct);
        return ApiResults.Ok(zones.Select(z => new ZoneDto(z.Id, z.Name, z.Countries, z.Active, z.SortOrder,
            [.. z.Rates.OrderBy(r => r.Method).ThenBy(r => r.MaxWeightGrams).Select(r => new RateDto(r.Id, r.Method, r.MaxWeightGrams, r.PriceCents, r.DaysMin, r.DaysMax))])).ToList());
    }
}
