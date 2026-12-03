using LalibelaWonders.Modules.Shop.Persistence.Entities;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Shop.Infrastructure;

/// <summary>Every stock change is one atomic UPDATE, so two checkouts can't both take the last piece, and each writes a
/// <see cref="StockMovement"/> (docs/modules/shop/domain-model.md#invariants). Call inside the caller's transaction.</summary>
internal sealed class StockOps(ShopStore store)
{
    /// <summary>Reserves <paramref name="quantity"/> if that much is free (on hand − reserved); false when it isn't.</summary>
    public async Task<bool> ReserveAsync(Guid variantId, int quantity, Guid orderId, CancellationToken ct)
    {
        var done = await store.Db.Variants.Where(v => v.Id == variantId && v.Active && v.OnHand - v.Reserved >= quantity)
            .ExecuteUpdateAsync(s => s.SetProperty(v => v.Reserved, v => v.Reserved + quantity), ct);
        if (done == 1) store.Stock(variantId, -quantity, StockReasons.Reserved, orderId, null, null);
        return done == 1;
    }

    /// <summary>An unpaid order's reservation ends: the pieces are free again.</summary>
    public async Task ReleaseAsync(Order order, Guid? by, CancellationToken ct)
    {
        foreach (var l in order.Lines)
        {
            await store.Db.Variants.Where(v => v.Id == l.VariantId)
                .ExecuteUpdateAsync(s => s.SetProperty(v => v.Reserved, v => v.Reserved - l.Quantity < 0 ? 0 : v.Reserved - l.Quantity), ct);
            store.Stock(l.VariantId, l.Quantity, StockReasons.Released, order.Id, null, by);
        }
    }

    /// <summary>Paid: reserved pieces leave the stock for good.</summary>
    public async Task SellAsync(Order order, CancellationToken ct)
    {
        foreach (var l in order.Lines)
        {
            await store.Db.Variants.Where(v => v.Id == l.VariantId)
                .ExecuteUpdateAsync(s => s
                    .SetProperty(v => v.Reserved, v => v.Reserved - l.Quantity < 0 ? 0 : v.Reserved - l.Quantity)
                    .SetProperty(v => v.OnHand, v => v.OnHand - l.Quantity < 0 ? 0 : v.OnHand - l.Quantity), ct);
            store.Stock(l.VariantId, 0, StockReasons.Sold, order.Id, $"{l.Quantity} sold", null);
        }
    }

    /// <summary>A paid order cancelled before it left: the pieces go back on the shelf.</summary>
    public async Task ReturnAsync(Order order, Guid? by, CancellationToken ct)
    {
        foreach (var l in order.Lines)
        {
            await store.Db.Variants.Where(v => v.Id == l.VariantId).ExecuteUpdateAsync(s => s.SetProperty(v => v.OnHand, v => v.OnHand + l.Quantity), ct);
            store.Stock(l.VariantId, l.Quantity, StockReasons.Returned, order.Id, null, by);
        }
    }

    /// <summary>Received or counted by staff; false when it would leave fewer on hand than are reserved.</summary>
    public async Task<bool> AdjustAsync(Guid variantId, int change, string reason, string? note, Guid? by, CancellationToken ct)
    {
        var done = await store.Db.Variants.Where(v => v.Id == variantId && v.OnHand + change >= v.Reserved && v.OnHand + change >= 0)
            .ExecuteUpdateAsync(s => s.SetProperty(v => v.OnHand, v => v.OnHand + change), ct);
        if (done == 1) store.Stock(variantId, change, reason, null, note, by);
        return done == 1;
    }
}
