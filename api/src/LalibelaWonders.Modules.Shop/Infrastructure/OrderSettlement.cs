using LalibelaWonders.Modules.Shop.Persistence.Entities;
using LalibelaWonders.Shared.Audit;

namespace LalibelaWonders.Modules.Shop.Infrastructure;

/// <summary>When a placed order's confirmed total is covered (a payment arrives, or staff confirm a shipping cost the
/// customer has already paid): it turns <c>paid</c>, its reserved stock is sold, the customer gets the receipt and staff
/// are told to pack it. The caller saves.</summary>
internal sealed class OrderSettlement(ShopStore store, StockOps stock, ShopNotifier notify)
{
    public async Task<bool> IfPaidAsync(Order o, CancellationToken ct)
    {
        if (o.Status != OrderStatus.Placed || o.ShippingConfirmedAtUtc is null || o.PaidCents < o.TotalCents) return false;
        await stock.SellAsync(o, ct);
        store.Move(o, OrderStatus.Paid, null);
        store.Db.Audit(null, ShopAuditActions.OrderPaid, "order", o.Id.ToString(), AuditEntries.Details(new { o.Reference, o.PaidCents, o.TotalCents }));
        notify.Customer(o, ShopNotifications.OrderPaid, new() { ["total"] = ShopNotifier.Money(o.TotalCents, o.Locale), ["track"] = notify.TrackLink(o) });
        await notify.StaffAsync(ShopPermissionCodes.OrdersManage, ShopNotifications.OrderReady, new() { ["reference"] = o.Reference, ["name"] = o.Name, ["link"] = notify.AdminLink(o) }, ct);
        store.Changed("products");
        return true;
    }
}
