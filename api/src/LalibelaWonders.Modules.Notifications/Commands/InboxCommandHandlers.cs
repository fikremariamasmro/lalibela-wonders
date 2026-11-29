using LalibelaWonders.Modules.Notifications.Persistence;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Notifications.Commands;

/// <summary>Marking the caller's own inbox items read.</summary>
internal sealed class InboxCommandHandlers(NotificationsDbContext db, TimeProvider clock)
{
    [NotAudited("A user's own read marks, not a business change.")]
    public async Task<IResult> MarkReadAsync(Caller caller, Guid id, CancellationToken ct)
    {
        var item = await db.InboxItems.FirstOrDefaultAsync(i => i.Id == id && i.UserId == caller.UserId, ct);
        if (item is null) return ApiResults.NotFound("That notification doesn't exist.");
        item.ReadAtUtc ??= clock.GetUtcNow();
        await db.SaveChangesAsync(ct);
        return Results.Json(ApiEnvelope.Ok());
    }

    [NotAudited("A user's own read marks, not a business change.")]
    public async Task<IResult> MarkAllReadAsync(Caller caller, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        await db.InboxItems.Where(i => i.UserId == caller.UserId && i.ReadAtUtc == null)
            .ExecuteUpdateAsync(s => s.SetProperty(i => i.ReadAtUtc, now), ct);
        return Results.Json(ApiEnvelope.Ok());
    }
}
