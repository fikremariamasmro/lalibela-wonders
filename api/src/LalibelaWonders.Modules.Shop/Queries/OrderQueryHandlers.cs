using LalibelaWonders.Modules.Shop.Contracts;
using LalibelaWonders.Modules.Shop.Infrastructure;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Shop.Queries;

/// <summary>Orders for the admin. Need <see cref="ShopPermissionCodes.OrdersView"/>.</summary>
internal sealed class OrderQueryHandlers(ShopStore store, ShopViews views)
{
    public async Task<IResult> ListAsync(Caller caller, string? status, string? search, int? page, int? pageSize, DateOnly? from, DateOnly? to, CancellationToken ct)
    {
        if (!caller.HasPermission(ShopPermissionCodes.OrdersView)) return ApiResults.Forbidden();
        if (search?.Length > 100) return ApiResults.Validation("Search is limited to 100 characters.");
        var q = store.Db.Orders.AsNoTracking().AsQueryable();
        q = status switch
        {
            null or "" => q,
            "open" => q.Where(o => OrderStatus.Open.Contains(o.Status)),
            _ => q.Where(o => o.Status == status),
        };
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = $"%{search.Trim().ToLowerInvariant().Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_")}%";
            q = q.Where(o => EF.Functions.Like(o.Reference.ToLower(), s, "\\") || EF.Functions.Like(o.Name.ToLower(), s, "\\") || EF.Functions.Like(o.Email.ToLower(), s, "\\"));
        }
        if (from is { } f && to is { } t)
        {
            if (t < f || t.DayNumber - f.DayNumber > 62) return ApiResults.Validation("A range of up to two months, from before to.");
            var start = new DateTimeOffset(f.ToDateTime(TimeOnly.MinValue), TimeSpan.FromHours(3)).ToUniversalTime();
            var end = new DateTimeOffset(t.AddDays(1).ToDateTime(TimeOnly.MinValue), TimeSpan.FromHours(3)).ToUniversalTime();
            q = q.Where(o => o.CreatedAtUtc >= start && o.CreatedAtUtc < end);
        }
        var total = await q.CountAsync(ct);
        var size = Math.Clamp(pageSize ?? 25, 1, from is null ? 100 : 300);
        var rows = await q.OrderBy(o => o.Status == OrderStatus.Placed && o.ShippingConfirmedAtUtc == null ? 0 : o.Status == OrderStatus.Paid ? 1 : o.Status == OrderStatus.Cleared ? 2 : o.Status == OrderStatus.Packed ? 3 : o.Status == OrderStatus.Placed ? 4 : 5)
            .ThenByDescending(o => o.CreatedAtUtc).Skip((Math.Max(1, page ?? 1) - 1) * size).Take(size)
            .Select(o => new OrderSummary(o.Id, o.Reference, o.Status, o.Name, o.Email, o.Address.Country, o.Locale, o.Lines.Sum(l => l.Quantity), o.TotalCents, o.PaidCents,
                o.Method, o.ReservedUntilUtc, o.CreatedAtUtc, o.ShippedAtUtc, o.ShippingConfirmedAtUtc != null))
            .ToListAsync(ct);
        return ApiResults.Ok(new OrderPage(rows, total));
    }

    public async Task<IResult> CountsAsync(Caller caller, CancellationToken ct)
    {
        if (!caller.HasPermission(ShopPermissionCodes.OrdersView)) return ApiResults.Forbidden();
        var byStatus = await store.Db.Orders.AsNoTracking().GroupBy(o => o.Status).Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.Count, ct);
        var dayStart = new DateTimeOffset(store.Today.ToDateTime(TimeOnly.MinValue), TimeSpan.FromHours(3)).ToUniversalTime();
        var monthStart = new DateTimeOffset(new DateOnly(store.Today.Year, store.Today.Month, 1).ToDateTime(TimeOnly.MinValue), TimeSpan.FromHours(3)).ToUniversalTime();
        var toConfirm = await store.Db.Orders.AsNoTracking().CountAsync(o => o.Status == OrderStatus.Placed && o.ShippingConfirmedAtUtc == null, ct);
        var newToday = await store.Db.Orders.AsNoTracking().CountAsync(o => o.CreatedAtUtc >= dayStart, ct);
        var lowStock = await store.Db.Variants.AsNoTracking().CountAsync(v => v.Active && v.OnHand - v.Reserved <= 1
            && store.Db.Products.Any(p => p.Id == v.ProductId && p.Status == ProductStatus.Published), ct);
        var paid = await store.Db.Orders.AsNoTracking().Where(o => o.CreatedAtUtc >= monthStart && o.Status != OrderStatus.Cancelled && o.Status != OrderStatus.Placed).SumAsync(o => (int?)o.TotalCents, ct) ?? 0;
        return ApiResults.Ok(new OrderCounts(byStatus, newToday, byStatus.GetValueOrDefault(OrderStatus.Paid) + byStatus.GetValueOrDefault(OrderStatus.Cleared), lowStock, paid, toConfirm));
    }

    public async Task<IResult> GetAsync(Caller caller, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(ShopPermissionCodes.OrdersView)) return ApiResults.Forbidden();
        var o = await store.FindOrderAsync(id, tracking: false, ct);
        return o is null ? ApiResults.NotFound("No such order.") : ApiResults.Ok(await views.OrderAsync(caller, o, ct));
    }
}
