using LalibelaWonders.Modules.Notifications.Persistence;
using LalibelaWonders.Modules.Notifications.Persistence.Entities;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Notifications;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Notifications.Commands;

/// <summary>Retrying a failed delivery and sending a test email. Needs <see cref="NotificationsPermissionCodes.DeliveryManage"/>.</summary>
internal sealed class DeliveryCommandHandlers(NotificationsDbContext db, IDataProtectionProvider protection, TimeProvider clock)
{
    public async Task<IResult> RetryAsync(Caller caller, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(NotificationsPermissionCodes.DeliveryManage)) return ApiResults.Forbidden();
        var delivery = await db.Deliveries.FirstOrDefaultAsync(d => d.Id == id, ct);
        if (delivery is null) return ApiResults.NotFound("That delivery doesn't exist.");
        if (delivery.Status != DeliveryStatus.Failed) return ApiResults.Conflict("Only a failed delivery can be retried.");
        if (delivery.Sensitive && delivery.TextBody == Infrastructure.DeliveryDispatcher.RemovedBody)
            return ApiResults.Conflict("This message's content was removed after sending; ask for a new link instead.");

        var now = clock.GetUtcNow();
        delivery.Status = DeliveryStatus.Pending;
        delivery.Attempts = 0;
        delivery.CreatedAtUtc = now;
        delivery.NextAttemptAtUtc = now;
        delivery.LastResult = "Retry requested.";
        db.Audit(caller.UserId, NotificationsAuditActions.DeliveryRetried, "delivery", delivery.Id.ToString());
        await db.SaveChangesAsync(ct);
        return Results.Json(ApiEnvelope.Ok("Queued to send again."));
    }

    public async Task<IResult> SendTestEmailAsync(Caller caller, CancellationToken ct)
    {
        if (!caller.HasPermission(NotificationsPermissionCodes.DeliveryManage)) return ApiResults.Forbidden();
        NotificationRequests.Stage(db, protection, NotificationsEvents.TestEmail, new NotificationRecipient(caller.UserId, caller.Email, caller.Name),
            new Dictionary<string, string> { ["name"] = caller.Name, ["sentAt"] = clock.GetUtcNow().ToString("yyyy-MM-dd HH:mm") });
        db.Audit(caller.UserId, NotificationsAuditActions.TestEmailSent, "user", caller.UserId.ToString());
        await db.SaveChangesAsync(ct);
        return Results.Json(ApiEnvelope.Ok($"A test email is on its way to {caller.Email}."), statusCode: StatusCodes.Status202Accepted);
    }
}
