using LalibelaWonders.Modules.Shop.Contracts;
using LalibelaWonders.Modules.Shop.Infrastructure;
using LalibelaWonders.Modules.Shop.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Localization;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Shop.Commands;

/// <summary>The shop's catalogue: categories, artisans, products, their texts per language, variants, publishing and stock.
/// Need <see cref="ShopPermissionCodes.CatalogManage"/> (docs/modules/shop/workflows.md#set-up-the-shop-staff).</summary>
internal sealed class CatalogCommandHandlers(ShopStore store, ShopViews views, StockOps stock)
{
    private static Dictionary<string, string[]> Errors() => [];

    /// <summary>Gives the record its address in a language, keeping the old one as a former address (it answers 301).</summary>
    private async Task<string?> SetSlugAsync(string type, Guid id, string locale, string slug, CancellationToken ct)
    {
        if (ShopRules.SlugProblem(slug) is { } problem) return problem;
        var taken = await store.Db.Slugs.FirstOrDefaultAsync(s => s.EntityType == type && s.Locale == locale && s.Value == slug, ct);
        if (taken is not null && taken.EntityId != id) return "Another one already has this address.";
        var current = await store.Db.Slugs.Where(s => s.EntityType == type && s.EntityId == id && s.Locale == locale && s.IsCurrent).ToListAsync(ct);
        if (current.Any(s => s.Value == slug)) return null;
        foreach (var c in current) c.IsCurrent = false;
        if (taken is not null) taken.IsCurrent = true;
        else store.Db.Slugs.Add(new ShopSlug { Id = Guid.CreateVersion7(), EntityType = type, EntityId = id, Locale = locale, Value = slug, IsCurrent = true, CreatedAtUtc = store.Now });
        return null;
    }

    public async Task<IResult> SaveCategoryAsync(Caller caller, Guid? id, SaveCategoryRequest r, CancellationToken ct)
    {
        if (!caller.HasPermission(ShopPermissionCodes.CatalogManage)) return ApiResults.Forbidden();
        Category? c = null;
        if (id is { } existing)
        {
            c = await store.Db.Categories.FirstOrDefaultAsync(x => x.Id == existing, ct);
            if (c is null) return ApiResults.NotFound("No such category.");
            if (ShopStore.Guard(c.Version, r.Version) is { } refused) return refused;
        }
        var e = Errors();
        var code = ShopRules.Blank(r.Code)?.ToUpperInvariant();
        if (!ShopRules.Code(code)) e["code"] = ["2–20 capital letters, digits and hyphens."];
        else if (await store.Db.Categories.AnyAsync(x => x.Code == code && x.Id != (id ?? Guid.Empty), ct)) e["code"] = ["Another category has this code."];
        var texts = r.Texts ?? [];
        foreach (var (locale, t) in texts)
        {
            if (!Locales.IsLaunch(locale)) { e[$"texts.{locale}"] = ["English, German or French."]; continue; }
            if (ShopRules.Blank(t.Name) is { } n && n.Length > 60) e[$"texts.{locale}.name"] = ["At most 60 characters."];
            if (ShopRules.Blank(t.Summary)?.Length > 300) e[$"texts.{locale}.summary"] = ["At most 300 characters."];
        }
        if (ShopRules.Blank(texts.GetValueOrDefault(Locales.Default)?.Name) is null) e["texts.en.name"] = ["The English name, please."];
        if (e.Count > 0) return ApiResults.Validation("Check the highlighted fields.", e);

        var created = c is null;
        c ??= new Category { Id = Guid.CreateVersion7(), CreatedAtUtc = store.Now };
        if (created) store.Db.Categories.Add(c);
        c.Code = code!; c.CoverImageId = r.CoverImageId; c.SortOrder = r.SortOrder; c.Active = r.Active; c.UpdatedAtUtc = store.Now;
        var translations = new Dictionary<string, ShopTexts>();
        foreach (var (locale, t) in texts)
        {
            var name = ShopRules.Blank(t.Name);
            if (name is null) continue;
            translations[locale] = new ShopTexts { Status = t.Status == TranslationStatus.Reviewed ? TranslationStatus.Reviewed : TranslationStatus.Draft, Name = name, Summary = ShopRules.Blank(t.Summary) };
            var slug = ShopRules.Blank(t.Slug) ?? ShopRules.SlugFrom(name);
            if (await SetSlugAsync("category", c.Id, locale, slug, ct) is { } problem) e[$"texts.{locale}.slug"] = [problem];
        }
        if (e.Count > 0) return ApiResults.Validation("Check the highlighted fields.", e);
        c.Translations = translations;
        store.Changed("categories", "products");
        store.Db.Audit(caller.UserId, ShopAuditActions.CategorySaved, "category", c.Id.ToString(), AuditEntries.Details(new { c.Code, created }));
        await store.Db.SaveChangesAsync(ct);
        return created ? ApiResults.Created(new { id = c.Id }, "Category added.") : ApiResults.Ok(new { id = c.Id }, "Category saved.");
    }

    public async Task<IResult> SaveArtisanAsync(Caller caller, Guid? id, SaveArtisanRequest r, CancellationToken ct)
    {
        if (!caller.HasPermission(ShopPermissionCodes.CatalogManage)) return ApiResults.Forbidden();
        Artisan? a = null;
        if (id is { } existing)
        {
            a = await store.Db.Artisans.FirstOrDefaultAsync(x => x.Id == existing, ct);
            if (a is null) return ApiResults.NotFound("No such artisan.");
            if (ShopStore.Guard(a.Version, r.Version) is { } refused) return refused;
        }
        var e = Errors();
        var name = ShopRules.Blank(r.Name);
        if (name is null || name.Length > 120) e["name"] = ["The artisan's name, at most 120 characters."];
        foreach (var (locale, story) in r.Stories ?? [])
        {
            if (!Locales.IsLaunch(locale)) e[$"stories.{locale}"] = ["English, German or French."];
            else if (ShopRules.Blank(story)?.Length > 4000) e[$"stories.{locale}"] = ["At most 4,000 characters."];
        }
        if (e.Count > 0) return ApiResults.Validation("Check the highlighted fields.", e);
        var created = a is null;
        a ??= new Artisan { Id = Guid.CreateVersion7(), CreatedAtUtc = store.Now };
        if (created) store.Db.Artisans.Add(a);
        a.Name = name!; a.DestinationId = r.DestinationId; a.PhotoId = r.PhotoId; a.SortOrder = r.SortOrder; a.Active = r.Active; a.UpdatedAtUtc = store.Now;
        a.Translations = (r.Stories ?? []).Where(x => ShopRules.Blank(x.Value) is not null).ToDictionary(x => x.Key, x => new ShopTexts { Story = ShopRules.Blank(x.Value) });
        store.Changed("artisans", "products");
        store.Db.Audit(caller.UserId, ShopAuditActions.ArtisanSaved, "artisan", a.Id.ToString(), AuditEntries.Details(new { a.Name, created }));
        await store.Db.SaveChangesAsync(ct);
        return created ? ApiResults.Created(new { id = a.Id }, "Artisan added.") : ApiResults.Ok(new { id = a.Id }, "Artisan saved.");
    }

    /// <summary>A new draft product: a title in English, its code (LWS-001, …) and English address made from the title.</summary>
    public async Task<IResult> CreateProductAsync(Caller caller, CreateProductRequest r, CancellationToken ct)
    {
        if (!caller.HasPermission(ShopPermissionCodes.CatalogManage)) return ApiResults.Forbidden();
        var title = ShopRules.Blank(r.Title);
        if (title is null || title.Length > 120) return ApiResults.Validation("Check the highlighted fields.", new Dictionary<string, string[]> { ["title"] = ["The product's English title, at most 120 characters."] });
        if (r.CategoryId is { } cat && !await store.Db.Categories.AnyAsync(c => c.Id == cat, ct))
            return ApiResults.Validation("Check the highlighted fields.", new Dictionary<string, string[]> { ["categoryId"] = ["No such category."] });
        var count = await store.Db.Products.CountAsync(ct);
        var code = $"LWS-{count + 1:D3}";
        while (await store.Db.Products.AnyAsync(p => p.Code == code, ct)) code = $"LWS-{++count + 1:D3}";
        var p = new Product
        {
            Id = Guid.CreateVersion7(), Code = code, CategoryId = r.CategoryId, Status = ProductStatus.Draft, SortOrder = count + 1,
            Translations = new() { [Locales.Default] = new ShopTexts { Status = TranslationStatus.Draft, Title = title } }, CreatedAtUtc = store.Now, UpdatedAtUtc = store.Now,
        };
        store.Db.Products.Add(p);
        var slug = ShopRules.SlugFrom(title);
        for (var n = 2; await store.Db.Slugs.AnyAsync(s => s.EntityType == "product" && s.Locale == Locales.Default && s.Value == slug, ct); n++) slug = $"{ShopRules.SlugFrom(title)}-{n}";
        await SetSlugAsync("product", p.Id, Locales.Default, slug, ct);
        store.Db.Audit(caller.UserId, ShopAuditActions.ProductCreated, "product", p.Id.ToString(), AuditEntries.Details(new { p.Code, title }));
        await store.Db.SaveChangesAsync(ct);
        return ApiResults.Created(new { id = p.Id }, $"{code} added as a draft.");
    }

    public async Task<IResult> SaveProductAsync(Caller caller, Guid id, SaveProductRequest r, CancellationToken ct)
    {
        if (!caller.HasPermission(ShopPermissionCodes.CatalogManage)) return ApiResults.Forbidden();
        var p = await store.FindProductAsync(id, tracking: true, ct);
        if (p is null) return ApiResults.NotFound("No such product.");
        if (ShopStore.Guard(p.Version, r.Version) is { } refused) return refused;
        var e = Errors();
        var code = ShopRules.Blank(r.Code)?.ToUpperInvariant();
        if (!ShopRules.Code(code)) e["code"] = ["2–20 capital letters, digits and hyphens."];
        else if (await store.Db.Products.AnyAsync(x => x.Code == code && x.Id != id, ct)) e["code"] = ["Another product has this code."];
        if (r.CategoryId is { } cat && !await store.Db.Categories.AnyAsync(c => c.Id == cat, ct)) e["categoryId"] = ["No such category."];
        if (r.ArtisanId is { } art && !await store.Db.Artisans.AnyAsync(a => a.Id == art, ct)) e["artisanId"] = ["No such artisan."];
        var materials = (r.Materials ?? []).Select(ShopRules.Blank).OfType<string>().Distinct().ToList();
        if (materials.Count > 8 || materials.Any(m => m.Length > 40)) e["materials"] = ["Up to 8 materials, 40 characters each."];
        var hs = ShopRules.Blank(r.HsCode);
        if (hs is not null && (hs.Length > 12 || !hs.All(ch => char.IsAsciiDigit(ch) || ch == '.'))) e["hsCode"] = ["Digits and dots, like 9703.10."];
        if ((r.GalleryImageIds ?? []).Count > 12) e["galleryImageIds"] = ["Up to 12 photos."];
        if (e.Count > 0) return ApiResults.Validation("Check the highlighted fields.", e);
        p.Code = code!; p.CategoryId = r.CategoryId; p.ArtisanId = r.ArtisanId; p.Materials = materials; p.OriginDestinationId = r.OriginDestinationId; p.HsCode = hs;
        p.CoverImageId = r.CoverImageId; p.GalleryImageIds = [.. (r.GalleryImageIds ?? []).Distinct()]; p.Featured = r.Featured; p.SortOrder = r.SortOrder; p.UpdatedAtUtc = store.Now;
        if (p.Status == ProductStatus.Published) store.Changed("products", $"product:{p.Id}");
        store.Db.Audit(caller.UserId, ShopAuditActions.ProductSaved, "product", id.ToString(), AuditEntries.Details(new { p.Code }));
        await store.Db.SaveChangesAsync(ct);
        return ApiResults.Ok(await views.ProductAsync(p, ct), "Saved.");
    }

    /// <summary>A language's texts and address, and its variants' option labels; reviewed texts show on the site.</summary>
    public async Task<IResult> SaveTranslationAsync(Caller caller, Guid id, string locale, ProductTranslationRequest r, CancellationToken ct)
    {
        if (!caller.HasPermission(ShopPermissionCodes.CatalogManage)) return ApiResults.Forbidden();
        if (!Locales.IsLaunch(locale)) return ApiResults.NotFound("English, German or French.");
        var p = await store.FindProductAsync(id, tracking: true, ct);
        if (p is null) return ApiResults.NotFound("No such product.");
        if (ShopStore.Guard(p.Version, r.Version) is { } refused) return refused;
        var t = r.Texts ?? new ProductTextsInput(null, null, null, null, null, null);
        var e = Errors();
        var reviewed = r.Status == TranslationStatus.Reviewed;
        void Limit(string field, string? v, int max) { if (ShopRules.Blank(v)?.Length > max) e[$"texts.{field}"] = [$"At most {max:N0} characters."]; }
        Limit("title", t.Title, 120); Limit("summary", t.Summary, 300); Limit("body", t.Body, 8000); Limit("care", t.Care, 1000); Limit("seoTitle", t.SeoTitle, 70); Limit("seoDescription", t.SeoDescription, 170);
        if (ShopRules.Blank(t.Title) is null) e["texts.title"] = ["The title, please."];
        if (reviewed && ShopRules.Blank(t.Summary) is null) e["texts.summary"] = ["A reviewed text needs its summary."];
        foreach (var (variantId, option) in r.Options ?? [])
        {
            if (p.Variants.All(v => v.Id != variantId)) e[$"options.{variantId}"] = ["Not this product's variant."];
            else if (ShopRules.Blank(option)?.Length > 120) e[$"options.{variantId}"] = ["At most 120 characters."];
        }
        var slug = ShopRules.Blank(r.Slug) ?? ShopRules.SlugFrom(t.Title);
        if (e.Count == 0 && await SetSlugAsync("product", p.Id, locale, slug, ct) is { } problem) e["slug"] = [problem];
        if (e.Count > 0) return ApiResults.Validation("Check the highlighted fields.", e);
        p.Translations[locale] = new ShopTexts
        {
            Status = reviewed ? TranslationStatus.Reviewed : TranslationStatus.Draft, Title = ShopRules.Blank(t.Title), Summary = ShopRules.Blank(t.Summary),
            Body = ShopRules.Blank(t.Body), Care = ShopRules.Blank(t.Care), SeoTitle = ShopRules.Blank(t.SeoTitle), SeoDescription = ShopRules.Blank(t.SeoDescription),
        };
        p.Translations = new Dictionary<string, ShopTexts>(p.Translations);
        foreach (var (variantId, option) in r.Options ?? [])
        {
            var v = p.Variants.First(x => x.Id == variantId);
            var options = new Dictionary<string, string>(v.Options);
            if (ShopRules.Blank(option) is { } o) options[locale] = o; else options.Remove(locale);
            v.Options = options;
        }
        p.UpdatedAtUtc = store.Now;
        if (p.Status == ProductStatus.Published) store.Changed("products", $"product:{p.Id}");
        store.Db.Audit(caller.UserId, ShopAuditActions.TranslationSaved, "product", id.ToString(), AuditEntries.Details(new { locale, status = r.Status }));
        await store.Db.SaveChangesAsync(ct);
        return ApiResults.Ok(await views.ProductAsync(p, ct), "Saved.");
    }

    /// <summary>The product's variants as a list: new ones start with no stock (receive stock separately); a variant
    /// left out is deactivated rather than deleted, as orders point to it.</summary>
    public async Task<IResult> SaveVariantsAsync(Caller caller, Guid id, VariantsRequest r, CancellationToken ct)
    {
        if (!caller.HasPermission(ShopPermissionCodes.CatalogManage)) return ApiResults.Forbidden();
        var p = await store.FindProductAsync(id, tracking: true, ct);
        if (p is null) return ApiResults.NotFound("No such product.");
        if (ShopStore.Guard(p.Version, r.Version) is { } refused) return refused;
        var input = r.Variants ?? [];
        var e = Errors();
        if (input.Count is 0 or > 20) e["variants"] = ["One to 20 variants."];
        var skus = new HashSet<string>(StringComparer.Ordinal);
        for (var i = 0; i < input.Count; i++)
        {
            var v = input[i];
            var sku = ShopRules.Blank(v.Sku)?.ToUpperInvariant();
            if (!ShopRules.Code(sku) || sku!.Length > 40) e[$"variants.{i}.sku"] = ["Capital letters, digits and hyphens."];
            else if (!skus.Add(sku) || await store.Db.Variants.AnyAsync(x => x.Sku == sku && x.ProductId != id, ct)) e[$"variants.{i}.sku"] = ["This SKU is already used."];
            if (v.Id is { } vid && p.Variants.All(x => x.Id != vid)) e[$"variants.{i}.id"] = ["Not this product's variant."];
            if (ShopRules.Blank(v.Option)?.Length > 120) e[$"variants.{i}.option"] = ["At most 120 characters."];
            if (v.PriceCents is < 100 or > 1_000_000) e[$"variants.{i}.priceCents"] = ["From US$ 1 to US$ 10,000."];
            if (v.WeightGrams is < 1 or > 30_000) e[$"variants.{i}.weightGrams"] = ["1 g to 30 kg."];
        }
        if (input.Count > 1 && input.Any(v => ShopRules.Blank(v.Option) is null)) e["variants"] = ["With more than one variant, each needs its option (size, material)."];
        if (e.Count > 0) return ApiResults.Validation("Check the highlighted fields.", e);
        var kept = new HashSet<Guid>();
        for (var i = 0; i < input.Count; i++)
        {
            var x = input[i];
            var v = x.Id is { } vid ? p.Variants.First(y => y.Id == vid) : null;
            if (v is null) { v = new Variant { Id = Guid.CreateVersion7(), ProductId = p.Id }; store.Db.Variants.Add(v); p.Variants.Add(v); }
            v.Sku = ShopRules.Blank(x.Sku)!.ToUpperInvariant(); v.Position = i; v.PriceCents = x.PriceCents; v.WeightGrams = x.WeightGrams; v.Active = x.Active;
            var options = new Dictionary<string, string>(v.Options);
            if (ShopRules.Blank(x.Option) is { } o) options[Locales.Default] = o; else options.Remove(Locales.Default);
            v.Options = options;
            kept.Add(v.Id);
        }
        foreach (var v in p.Variants.Where(v => !kept.Contains(v.Id))) v.Active = false;
        p.UpdatedAtUtc = store.Now;
        if (p.Status == ProductStatus.Published) store.Changed("products", $"product:{p.Id}");
        store.Db.Audit(caller.UserId, ShopAuditActions.VariantsSaved, "product", id.ToString(), AuditEntries.Details(new { count = input.Count }));
        await store.Db.SaveChangesAsync(ct);
        return ApiResults.Ok(await views.ProductAsync(p, ct), "Variants saved.");
    }

    /// <summary>publish (when the check passes), unpublish (back to draft) or archive.</summary>
    public async Task<IResult> ChangeStatusAsync(Caller caller, Guid id, string action, CancellationToken ct)
    {
        if (!caller.HasPermission(ShopPermissionCodes.CatalogManage)) return ApiResults.Forbidden();
        var p = await store.FindProductAsync(id, tracking: true, ct);
        if (p is null) return ApiResults.NotFound("No such product.");
        string to;
        switch (action)
        {
            case "publish":
                var problems = await views.ProblemsAsync(p, ct);
                if (problems.Count > 0) return ApiResults.Validation("Not ready to publish: " + string.Join(" ", problems.Select(x => x.Message)));
                to = ProductStatus.Published;
                p.PublishedAtUtc ??= store.Now;
                break;
            case "unpublish": to = ProductStatus.Draft; break;
            case "archive": to = ProductStatus.Archived; break;
            default: return ApiResults.NotFound("Unknown action.");
        }
        p.Status = to; p.UpdatedAtUtc = store.Now;
        store.Changed("products", $"product:{p.Id}", "categories", "sitemap");
        store.Db.Audit(caller.UserId, ShopAuditActions.ProductStatusChanged, "product", id.ToString(), AuditEntries.Details(new { p.Code, to }));
        await store.Db.SaveChangesAsync(ct);
        return ApiResults.Ok(await views.ProductAsync(p, ct), to switch { ProductStatus.Published => "Published: it shows on the shop within a minute.", ProductStatus.Archived => "Archived.", _ => "Back to draft: it no longer shows on the shop." });
    }

    /// <summary>Stock received or counted: never below what is reserved for placed orders.</summary>
    public async Task<IResult> ChangeStockAsync(Caller caller, Guid variantId, StockRequest r, CancellationToken ct)
    {
        if (!caller.HasPermission(ShopPermissionCodes.CatalogManage)) return ApiResults.Forbidden();
        var v = await store.Db.Variants.AsNoTracking().FirstOrDefaultAsync(x => x.Id == variantId, ct);
        if (v is null) return ApiResults.NotFound("No such variant.");
        var e = Errors();
        if (r.Change == 0 || Math.Abs(r.Change) > 1000) e["change"] = ["From −1,000 to 1,000, not 0."];
        if (r.Reason is null || !StockReasons.Manual.Contains(r.Reason)) e["reason"] = ["Received or adjusted."];
        var note = ShopRules.Blank(r.Note);
        if (note?.Length > 200) e["note"] = ["At most 200 characters."];
        if (r.Reason == StockReasons.Adjusted && note is null) e["note"] = ["Why the count changed (broken, found, recounted…)."];
        if (e.Count > 0) return ApiResults.Validation("Check the highlighted fields.", e);
        await using var tx = await store.Db.Database.BeginTransactionAsync(ct);
        if (!await stock.AdjustAsync(variantId, r.Change, r.Reason!, note, caller.UserId, ct))
            return ApiResults.Conflict($"That would leave fewer than the {v.Reserved} reserved for placed orders.");
        store.Changed("products", $"product:{v.ProductId}");
        store.Db.Audit(caller.UserId, ShopAuditActions.StockChanged, "variant", variantId.ToString(), AuditEntries.Details(new { v.Sku, r.Change, r.Reason }));
        await store.Db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        var now = await store.Db.Variants.AsNoTracking().FirstAsync(x => x.Id == variantId, ct);
        return ApiResults.Ok(ShopViews.Variant(now), $"{v.Sku}: {now.OnHand} on hand, {now.OnHand - now.Reserved} free.");
    }
}
