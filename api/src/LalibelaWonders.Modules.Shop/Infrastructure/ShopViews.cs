using System.Globalization;
using LalibelaWonders.Modules.Shop.Contracts;
using LalibelaWonders.Modules.Shop.Persistence.Entities;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Localization;
using LalibelaWonders.Shared.Media;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Shop.Infrastructure;

/// <summary>Shop rows as the admin sees them: texts per language with their addresses, the publish check, and the
/// actions the caller may take on an order now.</summary>
internal sealed class ShopViews(ShopStore store, IMediaLookup media, IStaffNames names)
{
    public static string V(uint version) => version.ToString(CultureInfo.InvariantCulture);

    public async Task<Dictionary<(Guid, string), string>> SlugsAsync(string type, IReadOnlyCollection<Guid> ids, CancellationToken ct) =>
        (await store.Db.Slugs.AsNoTracking().Where(s => s.EntityType == type && ids.Contains(s.EntityId) && s.IsCurrent).ToListAsync(ct))
            .ToDictionary(s => (s.EntityId, s.Locale), s => s.Value);

    public static IReadOnlyDictionary<string, LocaleTexts> Texts(Guid id, Dictionary<string, ShopTexts> t, Dictionary<(Guid, string), string> slugs) =>
        Locales.Launch.ToDictionary(l => l, l =>
        {
            var x = t.GetValueOrDefault(l);
            return new LocaleTexts(x?.Status, slugs.GetValueOrDefault((id, l)), x?.Name, x?.Title, x?.Summary, x?.Body, x?.Care, x?.SeoTitle, x?.SeoDescription);
        });

    public static IReadOnlyDictionary<string, string> LocaleStates(Dictionary<string, ShopTexts> t) =>
        Locales.Launch.ToDictionary(l => l, l => t.GetValueOrDefault(l)?.Status ?? "missing");

    /// <summary>A small WebP of the image, for lists.</summary>
    public static string? Preview(MediaImage? image) =>
        image?.Sources.Where(s => s.Format == "webp").OrderBy(s => Math.Abs(s.Width - 320)).Select(s => s.Url).FirstOrDefault();

    public static VariantDto Variant(Variant v) => new(v.Id, v.Sku, v.Position, v.Options, v.PriceCents, v.WeightGrams, v.OnHand, v.Reserved, v.Active);

    /// <summary>What still stops a product from going live (docs/modules/shop/domain-model.md#business-rules).</summary>
    public async Task<List<PublishProblem>> ProblemsAsync(Product p, CancellationToken ct)
    {
        var problems = new List<PublishProblem>();
        var en = p.Translations.GetValueOrDefault(Locales.Default);
        if (en?.Status != TranslationStatus.Reviewed || en.Title is null || en.Summary is null) problems.Add(new("english", "Write and review the English title and summary."));
        if (p.CategoryId is null) problems.Add(new("category", "Choose a category."));
        if (!p.Variants.Any(v => v.Active && v.PriceCents > 0)) problems.Add(new("variants", "Add at least one active variant with a price."));
        if (p.CoverImageId is not { } cover) problems.Add(new("cover", "Choose a cover photo."));
        else if (!(await media.FindAsync([cover], ct)).TryGetValue(cover, out var image) || !image.HasAlt) problems.Add(new("alt", "Describe the cover photo (alt text) in the photo library."));
        if (!await store.Db.Slugs.AnyAsync(s => s.EntityType == "product" && s.EntityId == p.Id && s.Locale == Locales.Default && s.IsCurrent, ct))
            problems.Add(new("address", "Give the product an English address."));
        return problems;
    }

    public async Task<ProductDetail> ProductAsync(Product p, CancellationToken ct)
    {
        var slugs = await SlugsAsync("product", [p.Id], ct);
        var problems = await ProblemsAsync(p, ct);
        var images = await media.FindAsync([.. new[] { p.CoverImageId }.OfType<Guid>().Concat(p.GalleryImageIds).Distinct()], ct);
        return new ProductDetail(p.Id, p.Code, p.Status, p.CategoryId, p.ArtisanId, p.Materials, p.OriginDestinationId, p.HsCode, p.CoverImageId, p.GalleryImageIds,
            p.Featured, p.SortOrder, Texts(p.Id, p.Translations, slugs), [.. p.Variants.OrderBy(v => v.Position).Select(Variant)], problems.Count == 0, problems,
            p.PublishedAtUtc, p.UpdatedAtUtc, V(p.Version), images);
    }

    public async Task<OrderDetail> OrderAsync(Caller caller, Order o, CancellationToken ct)
    {
        var people = await names.FindAsync([.. o.History.Select(h => h.By).Append(o.ClearedBy).Append(o.ShippingConfirmedBy).OfType<Guid>().Distinct()], ct);
        string? Name(Guid? id) => id is { } g ? people.GetValueOrDefault(g)?.Name : null;
        var a = o.Address;
        return new OrderDetail(o.Id, o.Reference, o.Status, o.Name, o.Email, o.Phone, o.Locale, new AddressDto(a.Name, a.Line1, a.Line2, a.City, a.Region, a.PostalCode, a.Country),
            o.Method, o.SubtotalCents, o.ShippingCents, o.TotalCents, o.PaidCents, o.WeightGrams, o.DaysMin, o.DaysMax, o.ReservedUntilUtc,
            o.ShippingConfirmedAtUtc, Name(o.ShippingConfirmedBy), ExportChecklist.Items.ToDictionary(i => i, i => o.Checklist.GetValueOrDefault(i)), Name(o.ClearedBy), o.ClearedAtUtc, o.Carrier, o.TrackingNumber,
            o.ShippedAtUtc, o.DeliveredAtUtc, o.CancelReason, o.GiftMessage, o.Note,
            [.. o.Lines.Select(l => new OrderLineDto(l.VariantId, l.ProductId, l.Title, l.Option, l.Sku, l.UnitCents, l.Quantity, l.UnitCents * l.Quantity, l.WeightGrams))],
            [.. o.History.OrderByDescending(h => h.AtUtc).Select(h => new OrderChangeDto(h.FromStatus, h.ToStatus, h.Reason, Name(h.By), h.AtUtc))],
            Actions(caller, o), V(o.Version), o.CreatedAtUtc);
    }

    /// <summary>The buttons the admin shows on an order now.</summary>
    private static List<string> Actions(Caller caller, Order o)
    {
        var actions = new List<string>();
        if (!caller.HasPermission(ShopPermissionCodes.OrdersManage)) return actions;
        if (o.Status == OrderStatus.Placed) actions.Add("confirmShipping");
        if (o.Status is OrderStatus.Paid or OrderStatus.Cleared) actions.Add("checklist");
        if (o.Status == OrderStatus.Cleared) actions.Add("pack");
        if (o.Status is OrderStatus.Cleared or OrderStatus.Packed) actions.Add("ship");
        if (o.Status == OrderStatus.Shipped) actions.Add("deliver");
        if (o.Status is OrderStatus.Placed or OrderStatus.Paid or OrderStatus.Cleared or OrderStatus.Packed) actions.Add("cancel");
        return actions;
    }
}
