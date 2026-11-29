using LalibelaWonders.Modules.Notifications.Contracts;
using LalibelaWonders.Modules.Notifications.Infrastructure;
using LalibelaWonders.Modules.Notifications.Persistence;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Notifications.Queries;

/// <summary>The delivery log, newest first, with recipients masked. Needs <see cref="NotificationsPermissionCodes.DeliveryView"/>.</summary>
internal sealed class DeliveryQueryHandlers(NotificationsDbContext db)
{
    public async Task<IResult> ListAsync(Caller caller, string? status, string? channel, string? eventCode, string? cursor, int? limit, CancellationToken ct)
    {
        if (!caller.HasPermission(NotificationsPermissionCodes.DeliveryView)) return ApiResults.Forbidden();
        var take = Math.Clamp(limit ?? 50, 1, 100);
        var query = db.Deliveries.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(status)) query = query.Where(d => d.Status == status);
        if (!string.IsNullOrWhiteSpace(channel)) query = query.Where(d => d.Channel == channel);
        if (!string.IsNullOrWhiteSpace(eventCode)) query = query.Where(d => d.Event == eventCode);
        if (cursor is not null)
        {
            if (!Guid.TryParse(cursor, out var before)) return ApiResults.Validation("That page cursor isn't valid.");
            query = query.Where(d => d.Id.CompareTo(before) < 0);
        }
        var rows = await query.OrderByDescending(d => d.Id).Take(take + 1)
            .Select(d => new { d.Id, d.Event, d.Channel, d.Address, d.Status, d.Attempts, d.LastResult, d.Sender, d.CreatedAtUtc, d.SentAtUtc, d.NextAttemptAtUtc })
            .ToListAsync(ct);
        var items = rows.Take(take).Select(d => new DeliveryResponse(d.Id, d.Event, d.Channel, Masking.Address(d.Channel, d.Address), d.Status, d.Attempts,
            d.LastResult, d.Sender, d.CreatedAtUtc, d.SentAtUtc, d.NextAttemptAtUtc)).ToList();
        return ApiResults.Ok(new DeliveryPageResponse(items, rows.Count > take ? rows[take - 1].Id.ToString() : null));
    }
}
