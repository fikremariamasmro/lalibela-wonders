using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;

namespace LalibelaWonders.Modules.Shop;

public static class ShopPermissionCodes
{
    public const string View = "shop.view";
    public const string CatalogManage = "shop.catalog.manage";
    public const string OrdersView = "shop.orders.view";
    public const string OrdersManage = "shop.orders.manage";
    public const string SettingsManage = "shop.settings.manage";
}

internal sealed class ShopPermissions : IPermissionCatalog
{
    public IEnumerable<PermissionDefinition> Permissions =>
    [
        new(ShopPermissionCodes.View, "See the shop's products, categories, artisans and shipping", false, Roles.ShopManager, Roles.Editor),
        new(ShopPermissionCodes.CatalogManage, "Write products, variants, stock, categories and artisans; publish them", false, Roles.ShopManager, Roles.Editor),
        new(ShopPermissionCodes.OrdersView, "See orders with customers' contact details and addresses", true, Roles.ShopManager),
        new(ShopPermissionCodes.OrdersManage, "Clear, pack, ship, deliver and cancel orders", false, Roles.ShopManager),
        new(ShopPermissionCodes.SettingsManage, "Shipping zones and rates", false, Roles.ShopManager),
    ];
}

public static class ProductStatus
{
    public const string Draft = "draft";
    public const string Published = "published";
    public const string Archived = "archived";
    public static readonly IReadOnlyList<string> All = [Draft, Published, Archived];
}

public static class TranslationStatus
{
    public const string Draft = "draft";
    public const string Reviewed = "reviewed";
}

public static class OrderStatus
{
    public const string Placed = "placed";
    public const string Paid = "paid";
    public const string Cleared = "cleared";
    public const string Packed = "packed";
    public const string Shipped = "shipped";
    public const string Delivered = "delivered";
    public const string Cancelled = "cancelled";
    public static readonly IReadOnlyList<string> All = [Placed, Paid, Cleared, Packed, Shipped, Delivered, Cancelled];
    /// <summary>Still to be handled by staff.</summary>
    public static readonly IReadOnlyList<string> Open = [Placed, Paid, Cleared, Packed];
}

public static class ShippingMethods
{
    public const string Standard = "standard";
    public const string Express = "express";
    public static readonly IReadOnlyList<string> All = [Standard, Express];
}

public static class StockReasons
{
    public const string Received = "received";
    public const string Reserved = "reserved";
    public const string Released = "released";
    public const string Sold = "sold";
    public const string Adjusted = "adjusted";
    public const string Returned = "returned";
    /// <summary>The reasons staff give by hand.</summary>
    public static readonly IReadOnlyList<string> Manual = [Received, Adjusted];
}

/// <summary>What must be true before an order leaves the country (docs/modules/shop/domain-model.md#business-rules).</summary>
public static class ExportChecklist
{
    public static readonly IReadOnlyList<string> Items = ["handmade", "receipt", "customs", "photos"];
}

public static class ShopAuditActions
{
    public const string CategorySaved = "shop.category.saved";
    public const string ArtisanSaved = "shop.artisan.saved";
    public const string ProductCreated = "shop.product.created";
    public const string ProductSaved = "shop.product.saved";
    public const string TranslationSaved = "shop.product.translation_saved";
    public const string VariantsSaved = "shop.product.variants_saved";
    public const string ProductStatusChanged = "shop.product.status_changed";
    public const string StockChanged = "shop.stock.changed";
    public const string ShippingSaved = "shop.shipping.saved";
    public const string OrderPlaced = "shop.order.placed";
    public const string ShippingConfirmed = "shop.order.shipping_confirmed";
    public const string OrderPaid = "shop.order.paid";
    public const string ChecklistSaved = "shop.order.checklist_saved";
    public const string OrderMoved = "shop.order.moved";
    public const string OrderCancelled = "shop.order.cancelled";
    public const string OrderExpired = "shop.order.expired";
}

internal sealed class ShopAuditCatalog : IAuditActionCatalog
{
    public IEnumerable<AuditActionDefinition> Actions =>
    [
        new(ShopAuditActions.CategorySaved, "Created or changed a shop category", AuditOutcome.Success),
        new(ShopAuditActions.ArtisanSaved, "Created or changed an artisan", AuditOutcome.Success),
        new(ShopAuditActions.ProductCreated, "Created a product", AuditOutcome.Success),
        new(ShopAuditActions.ProductSaved, "Changed a product's details", AuditOutcome.Success),
        new(ShopAuditActions.TranslationSaved, "Wrote or reviewed a product's texts in a language", AuditOutcome.Success),
        new(ShopAuditActions.VariantsSaved, "Changed a product's variants and prices", AuditOutcome.Success),
        new(ShopAuditActions.ProductStatusChanged, "Published, unpublished or archived a product", AuditOutcome.Success),
        new(ShopAuditActions.StockChanged, "Received or adjusted stock", AuditOutcome.Success),
        new(ShopAuditActions.ShippingSaved, "Changed shipping zones and rates", AuditOutcome.Success),
        new(ShopAuditActions.OrderPlaced, "A customer placed an order", AuditOutcome.Success),
        new(ShopAuditActions.ShippingConfirmed, "Confirmed an order's shipping cost", AuditOutcome.Success),
        new(ShopAuditActions.OrderPaid, "An order was paid in full", AuditOutcome.Success),
        new(ShopAuditActions.ChecklistSaved, "Ticked an order's export checklist", AuditOutcome.Success),
        new(ShopAuditActions.OrderMoved, "Packed, shipped or delivered an order", AuditOutcome.Success),
        new(ShopAuditActions.OrderCancelled, "Cancelled an order", AuditOutcome.Success),
        new(ShopAuditActions.OrderExpired, "An unpaid order was cancelled when its reservation ended", AuditOutcome.Success),
    ];
}

public static class ShopNotifications
{
    public const string OrderPlaced = "shop.order_placed";
    public const string PaymentReminder = "shop.payment_reminder";
    public const string ShippingConfirmed = "shop.shipping_confirmed";
    public const string OrderPaid = "shop.order_paid";
    public const string OrderShipped = "shop.order_shipped";
    public const string OrderDelivered = "shop.order_delivered";
    public const string OrderCancelled = "shop.order_cancelled";
    public const string OrderNew = "shop.order_new";
    public const string OrderReady = "shop.order_ready";
}

/// <summary>Outbox messages Shop handles itself.</summary>
public static class ShopMessages
{
    /// <summary>Something the shop site shows changed. Payload <c>{ tags }</c>; the worker revalidates them.</summary>
    public const string Changed = "shop.changed";
}

/// <summary>The owner type Payments knows orders by.</summary>
public static class OrderOwner
{
    public const string Type = "order";
}
