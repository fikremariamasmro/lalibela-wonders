using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Hosting;
using LalibelaWonders.Shared.Payments;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Shop.Infrastructure;

/// <summary>Every 15 minutes: a payment reminder a day before an unpaid order's reservation ends, and when it has ended
/// the order is cancelled and its stock freed (docs/modules/shop/workflows.md#reservations-worker-hourly). The clock only
/// runs once staff have confirmed the shipping cost: before that the customer has not been asked to pay.</summary>
internal sealed class ReservationsJob(ShopStore store, StockOps stock, ShopNotifier notify, IPaymentLedger ledger) : IRecurringJob
{
    public string Name => "shop.reservations";
    public TimeSpan Interval => TimeSpan.FromMinutes(15);
    public int BatchSize => 50;

    public async Task<int> RunAsync(CancellationToken ct)
    {
        var handled = 0;
        var now = store.Now;

        foreach (var o in await store.Db.Orders.Where(o => o.Status == OrderStatus.Placed && o.ShippingConfirmedAtUtc != null && o.ReminderSentAtUtc == null && o.ReservedUntilUtc > now && o.ReservedUntilUtc <= now.AddHours(24))
            .OrderBy(o => o.ReservedUntilUtc).Take(BatchSize).ToListAsync(ct))
        {
            var instructions = await ledger.InstructionsAsync("shop", o.Locale, ct);
            notify.Customer(o, ShopNotifications.PaymentReminder, new()
            {
                ["total"] = ShopNotifier.Money(o.TotalCents - o.PaidCents, o.Locale), ["instructions"] = instructions?.AsText(o.Locale, o.Reference) ?? "",
                ["reservedUntil"] = ShopNotifier.When(o.ReservedUntilUtc, o.Locale), ["track"] = notify.TrackLink(o),
            });
            o.ReminderSentAtUtc = now;
            handled++;
        }
        if (handled > 0) await store.Db.SaveChangesAsync(ct);

        var expired = await store.Db.Orders.Include(o => o.Lines).Where(o => o.Status == OrderStatus.Placed && o.ShippingConfirmedAtUtc != null && o.ReservedUntilUtc <= now)
            .OrderBy(o => o.ReservedUntilUtc).Take(BatchSize).ToListAsync(ct);
        foreach (var o in expired)
        {
            await using var tx = await store.Db.Database.BeginTransactionAsync(ct);
            await stock.ReleaseAsync(o, null, ct);
            var reason = o.Locale switch { "de" => "Die Zahlung ist nicht rechtzeitig eingegangen.", "fr" => "Le paiement n'est pas arrivé à temps.", _ => "The payment didn't arrive in time." };
            store.Move(o, OrderStatus.Cancelled, null, "Not paid in time");
            o.CancelReason = "Not paid in time";
            store.Db.Audit(null, ShopAuditActions.OrderExpired, "order", o.Id.ToString(), AuditEntries.Details(new { o.Reference }));
            notify.Customer(o, ShopNotifications.OrderCancelled, new() { ["reason"] = reason, ["shop"] = notify.ShopLink(o.Locale) });
            store.Changed("products");
            await store.Db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            handled++;
        }
        return handled < BatchSize ? 0 : handled;
    }
}
