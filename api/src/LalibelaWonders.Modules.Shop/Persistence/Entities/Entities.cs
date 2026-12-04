using System.Text.Json.Serialization;

namespace LalibelaWonders.Modules.Shop.Persistence.Entities;

/// <summary>One language's texts for a shop row; each row type uses some fields (docs/modules/shop/data-model.md).</summary>
public sealed record ShopTexts
{
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Status { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Name { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Title { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Summary { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Body { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Care { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Story { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? SeoTitle { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? SeoDescription { get; init; }
}

public sealed class Category
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public Guid? CoverImageId { get; set; }
    public int SortOrder { get; set; }
    public bool Active { get; set; } = true;
    public Dictionary<string, ShopTexts> Translations { get; set; } = [];
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public uint Version { get; set; }
}

public sealed class Artisan
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public Guid? DestinationId { get; set; }
    public Guid? PhotoId { get; set; }
    public int SortOrder { get; set; }
    public bool Active { get; set; } = true;
    public Dictionary<string, ShopTexts> Translations { get; set; } = [];
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public uint Version { get; set; }
}

public sealed class Product
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public Guid? CategoryId { get; set; }
    public Guid? ArtisanId { get; set; }
    public List<string> Materials { get; set; } = [];
    public Guid? OriginDestinationId { get; set; }
    public string? HsCode { get; set; }
    public Guid? CoverImageId { get; set; }
    public List<Guid> GalleryImageIds { get; set; } = [];
    public bool Featured { get; set; }
    public int SortOrder { get; set; }
    public string Status { get; set; } = ProductStatus.Draft;
    public Dictionary<string, ShopTexts> Translations { get; set; } = [];
    public DateTimeOffset? PublishedAtUtc { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public uint Version { get; set; }
    public List<Variant> Variants { get; set; } = [];
}

/// <summary>What is actually bought: one size or finish of a product, with its own price, weight and stock.</summary>
public sealed class Variant
{
    public Guid Id { get; set; }
    public Guid ProductId { get; set; }
    public string Sku { get; set; } = string.Empty;
    public int Position { get; set; }
    /// <summary>The option's label per language ("Small · silver-plated").</summary>
    public Dictionary<string, string> Options { get; set; } = [];
    public int PriceCents { get; set; }
    public int WeightGrams { get; set; }
    public int OnHand { get; set; }
    public int Reserved { get; set; }
    public bool Active { get; set; } = true;
}

public sealed class StockMovement
{
    public Guid Id { get; set; }
    public Guid VariantId { get; set; }
    public int Change { get; set; }
    public string Reason { get; set; } = string.Empty;
    public Guid? OrderId { get; set; }
    public string? Note { get; set; }
    public Guid? By { get; set; }
    public DateTimeOffset AtUtc { get; set; }
}

/// <summary>A product's or category's address in one language. Former ones answer 301.</summary>
public sealed class ShopSlug
{
    public Guid Id { get; set; }
    public string EntityType { get; set; } = string.Empty;
    public Guid EntityId { get; set; }
    public string Locale { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public bool IsCurrent { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
}

public sealed class ShippingZone
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    /// <summary>ISO country codes; <c>*</c> means every country not in another zone.</summary>
    public List<string> Countries { get; set; } = [];
    public bool Active { get; set; } = true;
    public int SortOrder { get; set; }
    public List<ShippingRate> Rates { get; set; } = [];
}

public sealed class ShippingRate
{
    public Guid Id { get; set; }
    public Guid ZoneId { get; set; }
    public string Method { get; set; } = ShippingMethods.Standard;
    public int MaxWeightGrams { get; set; }
    public int PriceCents { get; set; }
    public int DaysMin { get; set; }
    public int DaysMax { get; set; }
}

public sealed record Address
{
    public string Name { get; init; } = string.Empty;
    public string Line1 { get; init; } = string.Empty;
    public string? Line2 { get; init; }
    public string City { get; init; } = string.Empty;
    public string? Region { get; init; }
    public string? PostalCode { get; init; }
    public string Country { get; init; } = string.Empty;
}

/// <summary>A customer's purchase, from checkout to delivery (docs/modules/shop/domain-model.md).</summary>
public sealed class Order
{
    public Guid Id { get; set; }
    public string Reference { get; set; } = string.Empty;
    public string Status { get; set; } = OrderStatus.Placed;
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string Locale { get; set; } = "en";
    public Address Address { get; set; } = new();
    public string Method { get; set; } = ShippingMethods.Standard;
    public int SubtotalCents { get; set; }
    public int ShippingCents { get; set; }
    public int TotalCents { get; set; }
    public int PaidCents { get; set; }
    public int WeightGrams { get; set; }
    public int DaysMin { get; set; }
    public int DaysMax { get; set; }
    public DateTimeOffset ReservedUntilUtc { get; set; }
    /// <summary>When staff checked the day's postal rate and set the real shipping cost. Until then the checkout price is an
    /// estimate: no payment is asked for and the reservation does not run out.</summary>
    public DateTimeOffset? ShippingConfirmedAtUtc { get; set; }
    public Guid? ShippingConfirmedBy { get; set; }
    public DateTimeOffset? ReminderSentAtUtc { get; set; }
    public Dictionary<string, bool> Checklist { get; set; } = [];
    public Guid? ClearedBy { get; set; }
    public DateTimeOffset? ClearedAtUtc { get; set; }
    public string? Carrier { get; set; }
    public string? TrackingNumber { get; set; }
    public DateTimeOffset? ShippedAtUtc { get; set; }
    public DateTimeOffset? DeliveredAtUtc { get; set; }
    public string? CancelReason { get; set; }
    public string TrackingTokenHash { get; set; } = string.Empty;
    /// <summary>The token itself, encrypted with the data-protection keys, so later emails can carry the link.</summary>
    public string TrackingTokenProtected { get; set; } = string.Empty;
    public string? GiftMessage { get; set; }
    public string? Note { get; set; }
    public DateTimeOffset? ConsentAtUtc { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public uint Version { get; set; }
    public List<OrderLine> Lines { get; set; } = [];
    public List<OrderStatusChange> History { get; set; } = [];
}

public sealed class OrderLine
{
    public Guid Id { get; set; }
    public Guid OrderId { get; set; }
    public Guid VariantId { get; set; }
    public Guid ProductId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Option { get; set; }
    public string Sku { get; set; } = string.Empty;
    public int UnitCents { get; set; }
    public int Quantity { get; set; }
    public int WeightGrams { get; set; }
}

public sealed class OrderStatusChange
{
    public Guid Id { get; set; }
    public Guid OrderId { get; set; }
    public string? FromStatus { get; set; }
    public string ToStatus { get; set; } = string.Empty;
    public string? Reason { get; set; }
    public Guid? By { get; set; }
    public DateTimeOffset AtUtc { get; set; }
}

public sealed class ShopReferenceCounter
{
    public string Month { get; set; } = string.Empty;
    public int Last { get; set; }
}
