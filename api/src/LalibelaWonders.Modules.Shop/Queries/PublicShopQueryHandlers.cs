using LalibelaWonders.Modules.Shop.Contracts;
using LalibelaWonders.Modules.Shop.Infrastructure;
using LalibelaWonders.Modules.Shop.Persistence.Entities;
using LalibelaWonders.Shared.Catalog;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Localization;
using LalibelaWonders.Shared.Media;
using LalibelaWonders.Shared.Payments;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Shop.Queries;

/// <summary>The shop as visitors see it: published products in reviewed languages (English otherwise), what is in stock,
/// shipping prices, and an order through its tracking link (docs/modules/shop/api-reference.md#public-publicshop).</summary>
internal sealed class PublicShopQueryHandlers(ShopStore store, Shipping shipping, IMediaLookup media, ICatalogLookup catalog, IPaymentLedger ledger)
{
    private static string? Lang(string? locale) => Locales.IsLaunch(locale) ? locale : null;
    private static IResult BadLocale() => ApiResults.Validation("The locale is en, de or fr.");

    /// <summary>The texts to show: the language's when reviewed, English otherwise.</summary>
    private static ShopTexts Shown(Dictionary<string, ShopTexts> t, string locale) =>
        t.GetValueOrDefault(locale) is { Status: TranslationStatus.Reviewed } x ? x : t.GetValueOrDefault(Locales.Default) ?? new ShopTexts();

    private async Task<Dictionary<(Guid, string), string>> SlugsAsync(string type, IReadOnlyCollection<Guid> ids, CancellationToken ct) =>
        (await store.Db.Slugs.AsNoTracking().Where(s => s.EntityType == type && ids.Contains(s.EntityId) && s.IsCurrent).ToListAsync(ct)).ToDictionary(s => (s.EntityId, s.Locale), s => s.Value);

    private static string? SlugIn(Dictionary<(Guid, string), string> slugs, Guid id, Dictionary<string, ShopTexts> t, string locale) =>
        (t.GetValueOrDefault(locale)?.Status == TranslationStatus.Reviewed ? slugs.GetValueOrDefault((id, locale)) : null) ?? slugs.GetValueOrDefault((id, Locales.Default));

    public async Task<IResult> CategoriesAsync(string? locale, CancellationToken ct)
    {
        if (Lang(locale) is not { } l) return BadLocale();
        var rows = await store.Db.Categories.AsNoTracking().Where(c => c.Active).OrderBy(c => c.SortOrder).ToListAsync(ct);
        var counts = await store.Db.Products.AsNoTracking().Where(p => p.Status == ProductStatus.Published && p.CategoryId != null)
            .GroupBy(p => p.CategoryId!.Value).Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.Count, ct);
        var slugs = await SlugsAsync("category", [.. rows.Select(c => c.Id)], ct);
        var images = await media.FindAsync([.. rows.Select(c => c.CoverImageId).OfType<Guid>()], ct);
        return ApiResults.Ok(rows.Where(c => counts.GetValueOrDefault(c.Id) > 0 && SlugIn(slugs, c.Id, c.Translations, l) is not null).Select(c =>
            new PublicCategory(SlugIn(slugs, c.Id, c.Translations, l)!, Shown(c.Translations, l).Name ?? c.Code, Shown(c.Translations, l).Summary,
                c.CoverImageId is { } i ? images.GetValueOrDefault(i) : null, counts.GetValueOrDefault(c.Id))).ToList());
    }

    public async Task<IResult> ProductsAsync(string? locale, string? category, string? artisan, int? maxPrice, string? sort, CancellationToken ct)
    {
        if (Lang(locale) is not { } l) return BadLocale();
        var products = await store.Db.Products.AsNoTracking().Include(p => p.Variants).Where(p => p.Status == ProductStatus.Published).ToListAsync(ct);
        var categories = await store.Db.Categories.AsNoTracking().ToDictionaryAsync(c => c.Id, ct);
        var artisans = await store.Db.Artisans.AsNoTracking().ToDictionaryAsync(a => a.Id, ct);
        var productSlugs = await SlugsAsync("product", [.. products.Select(p => p.Id)], ct);
        var categorySlugs = await SlugsAsync("category", [.. categories.Keys], ct);
        // The cover, and the first other photo (shown when the pointer is over the card).
        Guid? SecondOf(Product p) => p.GalleryImageIds.FirstOrDefault(g => g != p.CoverImageId) is var g && g != Guid.Empty ? g : null;
        var images = await media.FindAsync([.. products.Select(p => p.CoverImageId).Concat(products.Select(SecondOf)).OfType<Guid>().Distinct()], ct);
        var cards = products.Select(p =>
        {
            var active = p.Variants.Where(v => v.Active).ToList();
            var c = p.CategoryId is { } cid ? categories.GetValueOrDefault(cid) : null;
            var cSlug = c is null ? null : SlugIn(categorySlugs, c.Id, c.Translations, l);
            return (p, card: new PublicProductCard(SlugIn(productSlugs, p.Id, p.Translations, l) ?? "", Shown(p.Translations, l).Title ?? p.Code, Shown(p.Translations, l).Summary,
                p.CoverImageId is { } i ? images.GetValueOrDefault(i) : null, active.Select(v => (int?)v.PriceCents).Min(), active.Any(v => v.OnHand - v.Reserved > 0),
                c is null || cSlug is null ? null : new PublicRef(cSlug, Shown(c.Translations, l).Name ?? c.Code), p.ArtisanId is { } aid ? artisans.GetValueOrDefault(aid)?.Name : null, p.Featured,
                active.Select(v => (int?)v.PriceCents).Max(), active.Sum(v => Math.Max(0, v.OnHand - v.Reserved)), SecondOf(p) is { } s ? images.GetValueOrDefault(s) : null));
        }).Where(x => x.card.Slug.Length > 0);
        if (!string.IsNullOrWhiteSpace(category)) cards = cards.Where(x => x.card.Category?.Slug == category);
        if (!string.IsNullOrWhiteSpace(artisan)) cards = cards.Where(x => x.card.Artisan is { } n && ShopRules.SlugFrom(n) == artisan);
        if (maxPrice is { } max) cards = cards.Where(x => x.card.PriceFromCents <= max * 100L);
        cards = sort switch
        {
            "price" => cards.OrderBy(x => x.card.PriceFromCents),
            "price-desc" => cards.OrderByDescending(x => x.card.PriceFromCents),
            "new" => cards.OrderByDescending(x => x.p.PublishedAtUtc),
            _ => cards.OrderByDescending(x => x.card.InStock).ThenByDescending(x => x.p.Featured).ThenBy(x => x.p.SortOrder),
        };
        return ApiResults.Ok(new PublicProductList(l, [.. cards.Select(x => x.card)]));
    }

    public async Task<IResult> ProductAsync(string slug, string? locale, CancellationToken ct)
    {
        if (Lang(locale) is not { } l) return BadLocale();
        var value = slug.ToLowerInvariant();
        var rows = await store.Db.Slugs.AsNoTracking().Where(s => s.EntityType == "product" && s.Value == value && (s.Locale == l || s.Locale == Locales.Default)).ToListAsync(ct);
        var row = rows.OrderBy(s => s.Locale == l ? 0 : 1).FirstOrDefault();
        if (row is null) return ApiResults.NotFound("No product has that address.");
        var p = await store.FindProductAsync(row.EntityId, tracking: false, ct);
        if (p is null || p.Status == ProductStatus.Draft) return ApiResults.NotFound("No product has that address.");
        var slugs = await SlugsAsync("product", [p.Id], ct);
        var current = SlugIn(slugs, p.Id, p.Translations, l);
        if (p.Status == ProductStatus.Archived) return ApiResults.Ok(new PublicMoved(null), "Moved.");
        if (!row.IsCurrent || current != value) return ApiResults.Ok(new PublicMoved(current), "Moved.");
        var t = Shown(p.Translations, l);
        var c = p.CategoryId is { } cid ? await store.Db.Categories.AsNoTracking().FirstOrDefaultAsync(x => x.Id == cid, ct) : null;
        var cSlugs = c is null ? [] : await SlugsAsync("category", [c.Id], ct);
        var a = p.ArtisanId is { } aid ? await store.Db.Artisans.AsNoTracking().FirstOrDefaultAsync(x => x.Id == aid && x.Active, ct) : null;
        var places = await catalog.FindAsync([.. new[] { p.OriginDestinationId, a?.DestinationId }.OfType<Guid>().Distinct()], ct);
        string? Place(Guid? id) => id is { } g && places.TryGetValue(g, out var x) && x.Published ? x.Headings.GetValueOrDefault(l) ?? x.Headings.GetValueOrDefault(Locales.Default) : null;
        var images = await media.FindAsync([.. new[] { p.CoverImageId, a?.PhotoId }.OfType<Guid>().Concat(p.GalleryImageIds).Distinct()], ct);
        var alternates = Locales.Launch.Select(x => (x, s: SlugIn(slugs, p.Id, p.Translations, x)))
            .Where(x => x.x == Locales.Default || p.Translations.GetValueOrDefault(x.x)?.Status == TranslationStatus.Reviewed).ToDictionary(x => x.x, x => x.s!);
        var variants = p.Variants.Where(v => v.Active).OrderBy(v => v.Position)
            .Select(v => new PublicVariant(v.Id, v.Sku, v.Options.GetValueOrDefault(l) ?? v.Options.GetValueOrDefault(Locales.Default), v.PriceCents, v.WeightGrams, Math.Clamp(v.OnHand - v.Reserved, 0, 10))).ToList();
        return ApiResults.Ok(new PublicProduct(p.Id, current!, l, alternates, t.Title ?? p.Code, t.Summary, t.Body, t.Care, t.SeoTitle ?? t.Title ?? p.Code, t.SeoDescription ?? t.Summary ?? "",
            p.Materials, Place(p.OriginDestinationId), c is null ? null : SlugIn(cSlugs, c.Id, c.Translations, l) is { } cs ? new PublicRef(cs, Shown(c.Translations, l).Name ?? c.Code) : null,
            a is null ? null : new PublicArtisan(a.Name, a.Translations.GetValueOrDefault(l)?.Story ?? a.Translations.GetValueOrDefault(Locales.Default)?.Story,
                a.PhotoId is { } ph ? images.GetValueOrDefault(ph) : null, Place(a.DestinationId)),
            p.CoverImageId is { } cov ? images.GetValueOrDefault(cov) : null, [.. p.GalleryImageIds.Select(g => images.GetValueOrDefault(g)).OfType<MediaImage>()], variants, p.UpdatedAtUtc));
    }

    public async Task<IResult> ArtisansAsync(string? locale, CancellationToken ct)
    {
        if (Lang(locale) is not { } l) return BadLocale();
        var rows = await store.Db.Artisans.AsNoTracking().Where(a => a.Active).OrderBy(a => a.SortOrder).ToListAsync(ct);
        var images = await media.FindAsync([.. rows.Select(a => a.PhotoId).OfType<Guid>()], ct);
        var places = await catalog.FindAsync([.. rows.Select(a => a.DestinationId).OfType<Guid>().Distinct()], ct);
        return ApiResults.Ok(rows.Select(a => new PublicArtisan(a.Name, a.Translations.GetValueOrDefault(l)?.Story ?? a.Translations.GetValueOrDefault(Locales.Default)?.Story,
            a.PhotoId is { } ph ? images.GetValueOrDefault(ph) : null,
            a.DestinationId is { } d && places.TryGetValue(d, out var x) && x.Published ? x.Headings.GetValueOrDefault(l) ?? x.Headings.GetValueOrDefault(Locales.Default) : null)).ToList());
    }

    /// <summary>Shipping for a cart to a country: each method's price and days for the parcel's weight.</summary>
    public async Task<IResult> QuoteAsync(QuoteRequest r, CancellationToken ct)
    {
        var lines = (r.Lines ?? []).GroupBy(l => l.VariantId).Select(g => (Id: g.Key, Quantity: Math.Clamp(g.Sum(x => x.Quantity), 1, 10))).Take(20).ToList();
        var ids = lines.Select(l => l.Id).ToList();
        var variants = await store.Db.Variants.AsNoTracking().Where(v => ids.Contains(v.Id) && v.Active).ToDictionaryAsync(v => v.Id, ct);
        var priced = lines.Where(l => variants.ContainsKey(l.Id)).Select(l => (Variant: variants[l.Id], l.Quantity)).ToList();
        var weight = Shipping.Weight(priced);
        var country = r.Country?.Trim().ToUpperInvariant();
        var options = ShopRules.Country(country) && priced.Count > 0 ? await shipping.OptionsAsync(country!, weight, ct) : [];
        return ApiResults.Ok(new QuoteResponse(priced.Sum(l => l.Variant.PriceCents * l.Quantity), weight, options, await shipping.CountriesAsync(ct)));
    }

    /// <summary>An order as its customer sees it, through the token in their emails.</summary>
    public async Task<IResult> TrackAsync(string token, string? locale, CancellationToken ct)
    {
        if (!OrderTokens.LooksValid(token)) return ApiResults.NotFound("No such order.");
        var hash = OrderTokens.Hash(token);
        var o = await store.Db.Orders.AsNoTracking().AsSplitQuery().Include(x => x.Lines).Include(x => x.History).FirstOrDefaultAsync(x => x.TrackingTokenHash == hash, ct);
        if (o is null) return ApiResults.NotFound("No such order.");
        var l = Lang(locale) ?? o.Locale;
        var instructions = o.Status == OrderStatus.Placed && o.ShippingConfirmedAtUtc is not null ? (await ledger.InstructionsAsync("shop", l, ct))?.AsText(l, o.Reference) : null;
        return ApiResults.Ok(new PublicOrder(o.Reference, o.Status, l, o.CreatedAtUtc,
            [.. o.Lines.Select(x => new PublicOrderLine(x.Title, x.Option, x.Quantity, x.UnitCents, x.UnitCents * x.Quantity))],
            o.SubtotalCents, o.ShippingCents, o.TotalCents, o.PaidCents, o.Method, o.DaysMin, o.DaysMax, o.Address.Name, o.Address.City, o.Address.Country,
            o.Carrier, o.TrackingNumber, o.ReservedUntilUtc, o.ShippingConfirmedAtUtc is not null, instructions,
            [.. o.History.OrderBy(h => h.AtUtc).Select(h => new OrderChangeDto(h.FromStatus, h.ToStatus, null, null, h.AtUtc))]));
    }
}
