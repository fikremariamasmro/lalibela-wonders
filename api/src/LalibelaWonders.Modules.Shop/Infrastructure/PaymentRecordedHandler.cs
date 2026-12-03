using System.Text.Json;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Outbox;
using LalibelaWonders.Shared.Payments;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Shop.Infrastructure;

/// <summary>Carries out <c>payments.payment_recorded</c> for orders: updates what is paid and, once the total is covered,
/// moves a placed order to <c>paid</c>, sells its reserved stock, sends the receipt and tells staff to pack it.</summary>
internal sealed class PaymentRecordedHandler(ShopStore store, StockOps stock, ShopNotifier notify) : IOutboxHandler
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public string Type => PaymentEvents.RecordedFor(OrderOwner.Type);

    public async Task HandleAsync(OutboxMessage message, CancellationToken ct)
    {
        var e = JsonSerializer.Deserialize<PaymentRecorded>(message.Payload, Json);
        if (e is null || e.OwnerType != OrderOwner.Type) return;
        await using var tx = await store.Db.Database.BeginTransactionAsync(ct);
        var o = await store.Db.Orders.Include(x => x.Lines).FirstOrDefaultAsync(x => x.Id == e.OwnerId, ct);
        if (o is null) return;
        o.PaidCents = e.PaidUsdCents;
        o.UpdatedAtUtc = store.Now;
        if (o.Status == OrderStatus.Placed && o.PaidCents >= o.TotalCents)
        {
            await stock.SellAsync(o, ct);
            store.Move(o, OrderStatus.Paid, null);
            store.Db.Audit(null, ShopAuditActions.OrderPaid, "order", o.Id.ToString(), AuditEntries.Details(new { o.Reference, o.PaidCents, o.TotalCents }));
            notify.Customer(o, ShopNotifications.OrderPaid, new() { ["total"] = ShopNotifier.Money(o.TotalCents, o.Locale), ["track"] = notify.TrackLink(o) });
            await notify.StaffAsync(ShopPermissionCodes.OrdersManage, ShopNotifications.OrderReady, new() { ["reference"] = o.Reference, ["name"] = o.Name, ["link"] = notify.AdminLink(o) }, ct);
            store.Changed("products");
        }
        await store.Db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }
}
