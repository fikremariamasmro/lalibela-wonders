using LalibelaWonders.Shared.Media;

namespace LalibelaWonders.Modules.Shop.Contracts;

// ---- Staff requests ------------------------------------------------------------------------------

public sealed record CategoryTextsInput(string? Name, string? Summary, string? Slug, string? Status);
public sealed record SaveCategoryRequest(string? Version, string? Code, Guid? CoverImageId, int SortOrder, bool Active, Dictionary<string, CategoryTextsInput>? Texts);
public sealed record SaveArtisanRequest(string? Version, string? Name, Guid? DestinationId, Guid? PhotoId, int SortOrder, bool Active, Dictionary<string, string?>? Stories);
public sealed record CreateProductRequest(string? Title, Guid? CategoryId);
public sealed record SaveProductRequest(
    string? Version, string? Code, Guid? CategoryId, Guid? ArtisanId, IReadOnlyList<string>? Materials, Guid? OriginDestinationId, string? HsCode,
    Guid? CoverImageId, IReadOnlyList<Guid>? GalleryImageIds, bool Featured, int SortOrder);
public sealed record ProductTextsInput(string? Title, string? Summary, string? Body, string? Care, string? SeoTitle, string? SeoDescription);
public sealed record ProductTranslationRequest(string? Version, string? Status, string? Slug, ProductTextsInput? Texts, Dictionary<Guid, string?>? Options);
public sealed record VariantInput(Guid? Id, string? Sku, string? Option, int PriceCents, int WeightGrams, bool Active);
public sealed record VariantsRequest(string? Version, IReadOnlyList<VariantInput>? Variants);
public sealed record StockRequest(int Change, string? Reason, string? Note);
public sealed record RateInput(string? Method, int MaxWeightGrams, int PriceCents, int DaysMin, int DaysMax);
public sealed record ZoneInput(Guid? Id, string? Name, IReadOnlyList<string>? Countries, bool Active, IReadOnlyList<RateInput>? Rates);
public sealed record ShippingRequest(IReadOnlyList<ZoneInput>? Zones);
public sealed record ChecklistRequest(string? Version, Dictionary<string, bool>? Items);
public sealed record ShipRequest(string? Version, string? Carrier, string? TrackingNumber);
public sealed record OrderVersionRequest(string? Version);
public sealed record ConfirmShippingRequest(string? Version, int? ShippingCents, string? Note);
public sealed record OrderReasonRequest(string? Version, string? Reason);

// ---- Public requests -----------------------------------------------------------------------------

public sealed record LineInput(Guid VariantId, int Quantity);
public sealed record QuoteRequest(string? Country, IReadOnlyList<LineInput>? Lines);
public sealed record AddressInput(string? Name, string? Line1, string? Line2, string? City, string? Region, string? PostalCode, string? Country);
public sealed record CheckoutRequest(
    string? Locale, string? Name, string? Email, string? Phone, AddressInput? Address, string? Method, IReadOnlyList<LineInput>? Lines,
    string? GiftMessage, string? Note, bool Consent, string? Website, string? Turnstile = null);

// ---- Staff responses -----------------------------------------------------------------------------

public sealed record LocaleTexts(string? Status, string? Slug, string? Name, string? Title, string? Summary, string? Body, string? Care, string? SeoTitle, string? SeoDescription);
public sealed record CategoryDto(Guid Id, string Code, Guid? CoverImageId, MediaImage? Cover, int SortOrder, bool Active, IReadOnlyDictionary<string, LocaleTexts> Texts, int Products, string Version);
public sealed record ArtisanDto(Guid Id, string Name, Guid? DestinationId, string? Place, Guid? PhotoId, MediaImage? Photo, int SortOrder, bool Active, IReadOnlyDictionary<string, string?> Stories, int Products, string Version);
public sealed record VariantDto(Guid Id, string Sku, int Position, IReadOnlyDictionary<string, string> Options, int PriceCents, int WeightGrams, int OnHand, int Reserved, bool Active);
public sealed record ProductSummary(
    Guid Id, string Code, string? Title, string Status, Guid? CategoryId, string? Category, Guid? CoverImageId, string? Preview, int? PriceFromCents, int Available, int VariantCount,
    IReadOnlyDictionary<string, string> Locales, bool Featured, int SortOrder, DateTimeOffset UpdatedAtUtc);
public sealed record PublishProblem(string Code, string Message);
public sealed record ProductDetail(
    Guid Id, string Code, string Status, Guid? CategoryId, Guid? ArtisanId, IReadOnlyList<string> Materials, Guid? OriginDestinationId, string? HsCode,
    Guid? CoverImageId, IReadOnlyList<Guid> GalleryImageIds, bool Featured, int SortOrder, IReadOnlyDictionary<string, LocaleTexts> Texts,
    IReadOnlyList<VariantDto> Variants, bool Ready, IReadOnlyList<PublishProblem> Problems, DateTimeOffset? PublishedAtUtc, DateTimeOffset UpdatedAtUtc, string Version,
    IReadOnlyDictionary<Guid, MediaImage> Images);
public sealed record StockMovementDto(Guid Id, Guid VariantId, string Sku, int Change, string Reason, string? OrderReference, string? Note, string? ByName, DateTimeOffset AtUtc);
public sealed record RateDto(Guid Id, string Method, int MaxWeightGrams, int PriceCents, int DaysMin, int DaysMax);
public sealed record ZoneDto(Guid Id, string Name, IReadOnlyList<string> Countries, bool Active, int SortOrder, IReadOnlyList<RateDto> Rates);

public sealed record OrderSummary(
    Guid Id, string Reference, string Status, string Name, string Email, string Country, string Locale, int ItemCount, int TotalCents, int PaidCents,
    string Method, DateTimeOffset ReservedUntilUtc, DateTimeOffset CreatedAtUtc, DateTimeOffset? ShippedAtUtc, bool ShippingConfirmed);
public sealed record OrderPage(IReadOnlyList<OrderSummary> Items, int Total);
public sealed record OrderLineDto(Guid VariantId, Guid ProductId, string Title, string? Option, string Sku, int UnitCents, int Quantity, int TotalCents, int WeightGrams);
public sealed record OrderChangeDto(string? From, string To, string? Reason, string? ByName, DateTimeOffset AtUtc);
public sealed record AddressDto(string Name, string Line1, string? Line2, string City, string? Region, string? PostalCode, string Country);
public sealed record OrderDetail(
    Guid Id, string Reference, string Status, string Name, string Email, string? Phone, string Locale, AddressDto Address, string Method,
    int SubtotalCents, int ShippingCents, int TotalCents, int PaidCents, int WeightGrams, int DaysMin, int DaysMax, DateTimeOffset ReservedUntilUtc,
    DateTimeOffset? ShippingConfirmedAtUtc, string? ShippingConfirmedByName, IReadOnlyDictionary<string, bool> Checklist, string? ClearedByName, DateTimeOffset? ClearedAtUtc, string? Carrier, string? TrackingNumber,
    DateTimeOffset? ShippedAtUtc, DateTimeOffset? DeliveredAtUtc, string? CancelReason, string? GiftMessage, string? Note,
    IReadOnlyList<OrderLineDto> Lines, IReadOnlyList<OrderChangeDto> History, IReadOnlyList<string> Actions, string Version, DateTimeOffset CreatedAtUtc);
public sealed record OrderCounts(IReadOnlyDictionary<string, int> ByStatus, int NewToday, int ToPack, int LowStock, int PaidThisMonthCents, int ToConfirm);

// ---- Public responses ----------------------------------------------------------------------------

public sealed record PublicCategory(string Slug, string Name, string? Summary, MediaImage? Cover, int Count);
public sealed record PublicRef(string Slug, string Name);
public sealed record PublicProductCard(
    string Slug, string Title, string? Summary, MediaImage? Cover, int? PriceFromCents, bool InStock, PublicRef? Category, string? Artisan, bool Featured,
    int? PriceToCents = null, int Left = 0, MediaImage? Second = null);
public sealed record PublicProductList(string Locale, IReadOnlyList<PublicProductCard> Items);
public sealed record PublicVariant(Guid Id, string Sku, string? Option, int PriceCents, int WeightGrams, int Available);
public sealed record PublicArtisan(string Name, string? Story, MediaImage? Photo, string? Place);
public sealed record PublicProduct(
    Guid Id, string Slug, string Locale, IReadOnlyDictionary<string, string> Alternates, string Title, string? Summary, string? Body, string? Care,
    string SeoTitle, string SeoDescription, IReadOnlyList<string> Materials, string? Origin, PublicRef? Category, PublicArtisan? Artisan,
    MediaImage? Cover, IReadOnlyList<MediaImage> Gallery, IReadOnlyList<PublicVariant> Variants, DateTimeOffset UpdatedAtUtc);
public sealed record PublicMoved(string? Slug);
public sealed record ShippingOption(string Method, int PriceCents, int DaysMin, int DaysMax);
public sealed record QuoteResponse(int SubtotalCents, int WeightGrams, IReadOnlyList<ShippingOption> Options, IReadOnlyList<string> Countries);
public sealed record OrderPlaced(string Reference, string TrackingToken);
public sealed record PublicOrderLine(string Title, string? Option, int Quantity, int UnitCents, int TotalCents);
public sealed record PublicOrder(
    string Reference, string Status, string Locale, DateTimeOffset CreatedAtUtc, IReadOnlyList<PublicOrderLine> Lines, int SubtotalCents, int ShippingCents,
    int TotalCents, int PaidCents, string Method, int DaysMin, int DaysMax, string Name, string City, string Country, string? Carrier, string? TrackingNumber,
    DateTimeOffset ReservedUntilUtc, bool ShippingConfirmed, string? Instructions, IReadOnlyList<OrderChangeDto> History);
