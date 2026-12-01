using LalibelaWonders.Modules.Payments.Contracts;
using LalibelaWonders.Modules.Payments.Infrastructure;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace LalibelaWonders.Modules.Payments.Queries;

/// <summary>What is owed and paid, the payments list, and instructions. Need <see cref="PaymentsPermissionCodes.View"/>.</summary>
internal sealed class PaymentQueryHandlers(Ledger ledger, IStaffNames names, IConfiguration configuration)
{
    public async Task<IResult> LedgerAsync(Caller caller, string ownerType, Guid ownerId, CancellationToken ct)
    {
        if (!caller.HasPermission(PaymentsPermissionCodes.View)) return ApiResults.Forbidden();
        var db = ledger.Db;
        var requests = await db.Requests.AsNoTracking().Where(r => r.OwnerType == ownerType && r.OwnerId == ownerId && r.Status != RequestStatus.Cancelled)
            .OrderBy(r => r.Kind == RequestKinds.Deposit ? 0 : 1).ThenBy(r => r.DueOn).ToListAsync(ct);
        var payments = await db.Payments.AsNoTracking().Where(p => p.OwnerType == ownerType && p.OwnerId == ownerId).OrderByDescending(p => p.ReceivedOn).ThenByDescending(p => p.CreatedAtUtc).ToListAsync(ct);
        var paid = payments.Sum(p => p.Effect);
        var owed = requests.Sum(r => r.AmountUsdCents);
        return ApiResults.Ok(new LedgerDto(ownerType, ownerId, [.. requests.Select(r => new RequestDto(r.Id, r.Kind, r.AmountUsdCents, r.DueOn, r.Status))],
            await Views.PaymentsAsync(payments, names, ct), paid, Math.Max(0, owed - paid),
            payments.Where(p => p.Status == PaymentStatus.AwaitingConfirmation).Sum(p => p.AmountUsdCents),
            (int)(configuration.GetValue("Payments:ConfirmAboveUsd", 2000m) * 100)));
    }

    public async Task<IResult> ListAsync(Caller caller, string? ownerType, Guid? ownerId, string? status, DateOnly? from, DateOnly? to, string? search, int? page, int? pageSize, CancellationToken ct)
    {
        if (!caller.HasPermission(PaymentsPermissionCodes.View)) return ApiResults.Forbidden();
        if (search?.Length > 100) return ApiResults.Validation("Search is limited to 100 characters.");
        var q = ledger.Db.Payments.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(ownerType)) q = q.Where(p => p.OwnerType == ownerType);
        if (ownerId is { } oid) q = q.Where(p => p.OwnerId == oid);
        if (!string.IsNullOrWhiteSpace(status)) q = q.Where(p => p.Status == status);
        if (from is { } f) q = q.Where(p => p.ReceivedOn >= f);
        if (to is { } t) q = q.Where(p => p.ReceivedOn <= t);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = $"%{search.Trim().ToLowerInvariant().Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_")}%";
            q = q.Where(p => EF.Functions.Like(p.OwnerReference.ToLower(), s, "\\") || EF.Functions.Like((p.Reference ?? "").ToLower(), s, "\\"));
        }
        var total = await q.CountAsync(ct);
        var size = Math.Clamp(pageSize ?? 25, 1, 100);
        var rows = await q.OrderByDescending(p => p.ReceivedOn).ThenByDescending(p => p.CreatedAtUtc).Skip((Math.Max(1, page ?? 1) - 1) * size).Take(size).ToListAsync(ct);
        return ApiResults.Ok(new PaymentPage(await Views.PaymentsAsync(rows, names, ct), total));
    }

    public async Task<IResult> InstructionsAsync(Caller caller, string site, CancellationToken ct)
    {
        if (!caller.HasPermission(PaymentsPermissionCodes.View)) return ApiResults.Forbidden();
        var x = await ledger.Db.Instructions.AsNoTracking().FirstOrDefaultAsync(i => i.Site == site, ct);
        return x is null ? ApiResults.NotFound("That site doesn't exist.") : ApiResults.Ok(Views.Instructions(x));
    }

    /// <summary>The display rates, for the public sites: how many of each currency one US dollar buys.</summary>
    public async Task<IResult> RatesAsync(CancellationToken ct)
    {
        var rows = await ledger.Db.Rates.AsNoTracking().ToListAsync(ct);
        var rates = new Dictionary<string, decimal> { ["USD"] = 1m };
        foreach (var r in rows) rates[r.Currency] = r.PerUsd;
        return ApiResults.Ok(new RatesDto("USD", rates, rows.Count == 0 ? null : rows.Min(r => r.UpdatedAtUtc)));
    }
}
