using LalibelaWonders.Modules.Shop.Contracts;
using LalibelaWonders.Modules.Shop.Infrastructure;
using LalibelaWonders.Modules.Shop.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Payments;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;

namespace LalibelaWonders.Modules.Shop.Commands;

/// <summary>Staff take a paid order through the export checklist, packing, shipping and delivery, or cancel it
/// (docs/modules/shop/workflows.md#pay-and-ship-staff). Need <see cref="ShopPermissionCodes.OrdersManage"/>.</summary>
internal sealed class OrderCommandHandlers(ShopStore store, StockOps stock, ShopViews views, ShopNotifier notify, OrderSettlement settle, IPaymentLedger ledger, IConfiguration configuration)
{
    private const string Entity = "order";

    private async Task<(Order? Order, IResult? Refused)> LoadAsync(Caller caller, Guid id, string? version, CancellationToken ct)
    {
        if (!caller.HasPermission(ShopPermissionCodes.OrdersManage)) return (null, ApiResults.Forbidden());
        var o = await store.FindOrderAsync(id, tracking: true, ct);
        if (o is null) return (null, ApiResults.NotFound("No such order."));
        return ShopStore.Guard(o.Version, version) is { } refused ? (null, refused) : (o, null);
    }

    private async Task<IResult> DoneAsync(Caller caller, Order o, string message, CancellationToken ct)
    {
        await store.Db.SaveChangesAsync(ct);
        var fresh = await store.FindOrderAsync(o.Id, tracking: false, ct);
        return ApiResults.Ok(await views.OrderAsync(caller, fresh!, ct), message);
    }

    /// <summary>Staff weigh the parcel, check the day's postal rate and set the real shipping cost. The customer is then asked
    /// to pay the confirmed total and the reservation clock starts. It can be corrected until the order is paid.</summary>
    public async Task<IResult> ConfirmShippingAsync(Caller caller, Guid id, ConfirmShippingRequest r, CancellationToken ct)
    {
        var (o, refused) = await LoadAsync(caller, id, r.Version, ct);
        if (o is null) return refused!;
        if (o.Status != OrderStatus.Placed) return ApiResults.Conflict("The shipping cost is confirmed before the order is paid.");
        var note = ShopRules.Blank(r.Note);
        var e = new Dictionary<string, string[]>();
        if (r.ShippingCents is not (>= 0 and <= 500_000)) e["shippingCents"] = ["Today's shipping cost in US$ (up to 5,000)."];
        if (note?.Length > 500) e["note"] = ["At most 500 characters."];
        if (e.Count > 0) return ApiResults.Validation("Check the highlighted fields.", e);

        var estimate = o.ShippingCents;
        var hours = configuration.GetValue<int?>("Shop:ReservationHours") ?? 72;
        o.ShippingCents = r.ShippingCents!.Value;
        o.TotalCents = o.SubtotalCents + o.ShippingCents;
        o.ShippingConfirmedAtUtc = store.Now; o.ShippingConfirmedBy = caller.UserId;
        o.ReservedUntilUtc = store.Now.AddHours(hours); o.ReminderSentAtUtc = null; o.UpdatedAtUtc = store.Now;
        store.Db.Audit(caller.UserId, ShopAuditActions.ShippingConfirmed, Entity, id.ToString(), AuditEntries.Details(new { o.Reference, estimate, o.ShippingCents, o.TotalCents }));

        await using var tx = await store.Db.Database.BeginTransactionAsync(ct);
        var paid = await settle.IfPaidAsync(o, ct);
        if (!paid)
        {
            var instructions = await ledger.InstructionsAsync("shop", o.Locale, ct);
            notify.Customer(o, ShopNotifications.ShippingConfirmed, new()
            {
                ["lines"] = ShopNotifier.Lines(o), ["subtotal"] = ShopNotifier.Money(o.SubtotalCents, o.Locale), ["shipping"] = ShopNotifier.Money(o.ShippingCents, o.Locale),
                ["total"] = ShopNotifier.Money(o.TotalCents, o.Locale), ["due"] = ShopNotifier.Money(Math.Max(0, o.TotalCents - o.PaidCents), o.Locale),
                ["method"] = ShopNotifier.Method(o), ["note"] = note ?? "", ["instructions"] = instructions?.AsText(o.Locale, o.Reference) ?? "",
                ["reservedUntil"] = ShopNotifier.When(o.ReservedUntilUtc, o.Locale), ["track"] = notify.TrackLink(o),
            });
        }
        var result = await DoneAsync(caller, o, paid
            ? o.PaidCents > o.TotalCents ? $"Confirmed and paid. {o.Name} paid more than the total: record the refund on the Payments tab." : "Confirmed: already paid, so it is ready to pack."
            : $"Confirmed: {o.Name} has the final total and how to pay.", ct);
        await tx.CommitAsync(ct);
        await ledger.ReplaceRequestsAsync(OrderOwner.Type, o.Id, o.Reference, [new LedgerRequest("full", o.TotalCents, DateOnly.FromDateTime(o.ReservedUntilUtc.UtcDateTime))], caller.UserId, ct);
        return result;
    }

    /// <summary>Ticks the export checklist; when everything is ticked a paid order is cleared for packing.</summary>
    public async Task<IResult> ChecklistAsync(Caller caller, Guid id, ChecklistRequest r, CancellationToken ct)
    {
        var (o, refused) = await LoadAsync(caller, id, r.Version, ct);
        if (o is null) return refused!;
        if (o.Status is not (OrderStatus.Paid or OrderStatus.Cleared)) return ApiResults.Conflict("The checklist is done once the order is paid, before it is packed.");
        var items = r.Items ?? [];
        if (items.Keys.Any(k => !ExportChecklist.Items.Contains(k))) return ApiResults.Validation("Unknown checklist item.");
        o.Checklist = ExportChecklist.Items.ToDictionary(i => i, i => items.GetValueOrDefault(i));
        var complete = ExportChecklist.Items.All(i => o.Checklist[i]);
        if (complete && o.Status == OrderStatus.Paid)
        {
            o.ClearedBy = caller.UserId; o.ClearedAtUtc = store.Now;
            store.Move(o, OrderStatus.Cleared, caller.UserId);
        }
        else if (!complete && o.Status == OrderStatus.Cleared)
        {
            o.ClearedBy = null; o.ClearedAtUtc = null;
            store.Move(o, OrderStatus.Paid, caller.UserId, "Checklist reopened");
        }
        o.UpdatedAtUtc = store.Now;
        store.Db.Audit(caller.UserId, ShopAuditActions.ChecklistSaved, Entity, id.ToString(), AuditEntries.Details(new { o.Reference, complete }));
        return await DoneAsync(caller, o, complete ? "Cleared for export: pack it." : "Checklist saved.", ct);
    }

    public async Task<IResult> PackAsync(Caller caller, Guid id, OrderVersionRequest r, CancellationToken ct)
    {
        var (o, refused) = await LoadAsync(caller, id, r.Version, ct);
        if (o is null) return refused!;
        if (o.Status != OrderStatus.Cleared) return ApiResults.Conflict("An order is packed once it is cleared for export.");
        store.Move(o, OrderStatus.Packed, caller.UserId);
        store.Db.Audit(caller.UserId, ShopAuditActions.OrderMoved, Entity, id.ToString(), AuditEntries.Details(new { o.Reference, to = OrderStatus.Packed }));
        return await DoneAsync(caller, o, "Packed.", ct);
    }

    public async Task<IResult> ShipAsync(Caller caller, Guid id, ShipRequest r, CancellationToken ct)
    {
        var (o, refused) = await LoadAsync(caller, id, r.Version, ct);
        if (o is null) return refused!;
        if (o.Status is not (OrderStatus.Cleared or OrderStatus.Packed)) return ApiResults.Conflict("An order ships once it is cleared for export.");
        var carrier = ShopRules.Blank(r.Carrier);
        var tracking = ShopRules.Blank(r.TrackingNumber);
        var e = new Dictionary<string, string[]>();
        if (carrier is not { Length: <= 40 }) e["carrier"] = ["The carrier (DHL, EMS, …)."];
        if (tracking is not { Length: <= 60 }) e["trackingNumber"] = ["The tracking number."];
        if (e.Count > 0) return ApiResults.Validation("Check the highlighted fields.", e);
        o.Carrier = carrier; o.TrackingNumber = tracking; o.ShippedAtUtc = store.Now;
        store.Move(o, OrderStatus.Shipped, caller.UserId);
        notify.Customer(o, ShopNotifications.OrderShipped, new() { ["carrier"] = carrier!, ["tracking"] = tracking!, ["track"] = notify.TrackLink(o) });
        store.Db.Audit(caller.UserId, ShopAuditActions.OrderMoved, Entity, id.ToString(), AuditEntries.Details(new { o.Reference, to = OrderStatus.Shipped, carrier }));
        return await DoneAsync(caller, o, $"Shipped: {o.Name} has the tracking number.", ct);
    }

    public async Task<IResult> DeliverAsync(Caller caller, Guid id, OrderVersionRequest r, CancellationToken ct)
    {
        var (o, refused) = await LoadAsync(caller, id, r.Version, ct);
        if (o is null) return refused!;
        if (o.Status != OrderStatus.Shipped) return ApiResults.Conflict("Only a shipped order is delivered.");
        o.DeliveredAtUtc = store.Now;
        store.Move(o, OrderStatus.Delivered, caller.UserId);
        notify.Customer(o, ShopNotifications.OrderDelivered, new() { ["track"] = notify.TrackLink(o) });
        store.Db.Audit(caller.UserId, ShopAuditActions.OrderMoved, Entity, id.ToString(), AuditEntries.Details(new { o.Reference, to = OrderStatus.Delivered }));
        return await DoneAsync(caller, o, "Delivered.", ct);
    }

    /// <summary>Before it ships: reserved stock is freed (unpaid) or put back (paid); refunds are recorded in Payments.</summary>
    public async Task<IResult> CancelAsync(Caller caller, Guid id, OrderReasonRequest r, CancellationToken ct)
    {
        var (o, refused) = await LoadAsync(caller, id, r.Version, ct);
        if (o is null) return refused!;
        if (o.Status is OrderStatus.Shipped or OrderStatus.Delivered or OrderStatus.Cancelled) return ApiResults.Conflict("A shipped or cancelled order can't be cancelled.");
        var reason = ShopRules.Blank(r.Reason);
        if (reason is not { Length: <= 300 }) return ApiResults.Validation("Check the highlighted fields.", new Dictionary<string, string[]> { ["reason"] = ["Why, in a few words (the customer sees it)."] });
        await using var tx = await store.Db.Database.BeginTransactionAsync(ct);
        if (o.Status == OrderStatus.Placed) await stock.ReleaseAsync(o, caller.UserId, ct);
        else await stock.ReturnAsync(o, caller.UserId, ct);
        o.CancelReason = reason;
        store.Move(o, OrderStatus.Cancelled, caller.UserId, reason);
        notify.Customer(o, ShopNotifications.OrderCancelled, new() { ["reason"] = reason!, ["shop"] = notify.ShopLink(o.Locale) });
        store.Changed("products");
        store.Db.Audit(caller.UserId, ShopAuditActions.OrderCancelled, Entity, id.ToString(), AuditEntries.Details(new { o.Reference, reason, paid = o.PaidCents }));
        var result = await DoneAsync(caller, o, o.PaidCents > 0 ? "Cancelled. Record the refund on the Payments tab." : "Cancelled.", ct);
        await tx.CommitAsync(ct);
        return result;
    }
}
