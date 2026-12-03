using System.Globalization;
using LalibelaWonders.Modules.Shop.Persistence;
using LalibelaWonders.Modules.Shop.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Shop.Infrastructure;

/// <summary>Loading shop rows, giving out order references, stock movements, order history and cache refreshes.</summary>
internal sealed class ShopStore(ShopDbContext db, TimeProvider clock)
{
    public ShopDbContext Db => db;
    public DateTimeOffset Now => clock.GetUtcNow();
    public DateOnly Today => DateOnly.FromDateTime(clock.GetUtcNow().ToOffset(TimeSpan.FromHours(3)).DateTime);

    public const string Stale = "Someone else changed this. Reload it and make your change again.";

    public Task<Product?> FindProductAsync(Guid id, bool tracking, CancellationToken ct)
    {
        var q = db.Products.Include(p => p.Variants).Where(p => p.Id == id);
        return (tracking ? q : q.AsNoTracking()).FirstOrDefaultAsync(ct);
    }

    public Task<Order?> FindOrderAsync(Guid id, bool tracking, CancellationToken ct)
    {
        var q = db.Orders.AsSplitQuery().Include(o => o.Lines).Include(o => o.History).Where(o => o.Id == id);
        return (tracking ? q : q.AsNoTracking()).FirstOrDefaultAsync(ct);
    }

    /// <summary>The next order reference in the month, safe against two checkouts at once: <c>LWS-2612-0007</c>.</summary>
    public async Task<string> NextReferenceAsync(CancellationToken ct)
    {
        var month = Today.ToString("yyMM", CultureInfo.InvariantCulture);
        var next = await db.Database.SqlQuery<int>($"""
            INSERT INTO shop.reference_counters (month, last) VALUES ({month}, 1)
            ON CONFLICT (month) DO UPDATE SET last = shop.reference_counters.last + 1
            RETURNING last AS "Value"
            """).ToListAsync(ct);
        return $"LWS-{month}-{next[0]:D4}";
    }

    public static IResult? Guard(uint current, string? version)
    {
        if (!uint.TryParse(version, NumberStyles.None, CultureInfo.InvariantCulture, out var v)) return ApiResults.Validation("The version is missing.");
        return v != current ? ApiResults.Conflict(Stale) : null;
    }

    public void Move(Order order, string to, Guid? by, string? reason = null)
    {
        db.StatusChanges.Add(new OrderStatusChange { Id = Guid.CreateVersion7(), OrderId = order.Id, FromStatus = order.Status, ToStatus = to, Reason = reason, By = by, AtUtc = Now });
        order.Status = to;
        order.UpdatedAtUtc = Now;
    }

    public void Stock(Guid variantId, int change, string reason, Guid? orderId, string? note, Guid? by) =>
        db.StockMovements.Add(new StockMovement { Id = Guid.CreateVersion7(), VariantId = variantId, Change = change, Reason = reason, OrderId = orderId, Note = note, By = by, AtUtc = Now });

    /// <summary>The shop site shows something that changed: its pages with these cache tags are refreshed by the worker.</summary>
    public void Changed(params string[] tags) => db.Stage(ShopMessages.Changed, AuditEntries.Details(new { tags }));
}
