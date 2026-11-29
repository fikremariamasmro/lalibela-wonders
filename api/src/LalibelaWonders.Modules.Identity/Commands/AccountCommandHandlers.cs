using LalibelaWonders.Modules.Identity.Contracts;
using LalibelaWonders.Modules.Identity.Infrastructure;
using LalibelaWonders.Modules.Identity.Persistence;
using LalibelaWonders.Modules.Identity.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Notifications;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Identity.Commands;

/// <summary>A signed-in user's own account: password, recovery codes, device sessions, push.
/// Needs only a signed-in caller; every action is on the caller's own rows.</summary>
internal sealed class AccountCommandHandlers(IdentityDbContext db, Passwords passwords, TwoFactorSecrets secrets, IdentityNotifier notifier, TimeProvider clock)
{
    public async Task<IResult> ChangePasswordAsync(Caller caller, Guid? currentSession, ChangePasswordRequest request, CancellationToken ct)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == caller.UserId && u.IsActive, ct);
        if (user is null) return ApiResults.Unauthorized();
        if (!passwords.Verify(user, request.CurrentPassword ?? "", out _))
            return ApiResults.Validation("Your current password is incorrect.", new Dictionary<string, string[]> { ["currentPassword"] = ["Your current password is incorrect."] });
        if (PasswordPolicy.Problem(request.NewPassword, user.Email) is { } problem)
            return ApiResults.Validation(problem, new Dictionary<string, string[]> { ["newPassword"] = [problem] });

        var now = clock.GetUtcNow();
        user.PasswordHash = passwords.Hash(user, request.NewPassword!);
        await Sessions.SecurityChangeAsync(db, user, "password_changed", now, ct, keepFamily: currentSession);
        db.Audit(caller.UserId, IdentityAuditActions.PasswordChanged, "user", user.Id.ToString());
        notifier.Send(db, IdentityNotifications.PasswordChanged, user, new() { ["change"] = "changed" });
        await db.SaveChangesAsync(ct);
        return Results.Json(ApiEnvelope.Ok("Your password is changed. Your other devices are signed out."));
    }

    public async Task<IResult> RegenerateRecoveryCodesAsync(Caller caller, RecoveryCodesRequest request, CancellationToken ct)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == caller.UserId && u.IsActive, ct);
        if (user is null || !user.TwoFactorEnabled) return ApiResults.Unauthorized();
        var now = clock.GetUtcNow();
        var step = Totp.Verify(secrets.Unprotect(user.TwoFactorSecret!), request.Code ?? "", now, user.LastTotpStep);
        if (step is null) return IdentityResults.InvalidCode();

        user.LastTotpStep = step.Value;
        var codes = await RecoveryCodes.ReplaceAsync(db, user.Id, now, ct);
        db.Audit(caller.UserId, IdentityAuditActions.RecoveryCodesRegenerated, "user", user.Id.ToString());
        await db.SaveChangesAsync(ct);
        return ApiResults.Ok(new RecoveryCodesResponse(codes));
    }

    public async Task<IResult> RevokeSessionAsync(Caller caller, Guid familyId, CancellationToken ct)
    {
        var owns = await db.RefreshTokens.AnyAsync(t => t.FamilyId == familyId && t.UserId == caller.UserId, ct);
        if (!owns) return ApiResults.NotFound("That session doesn't exist.");
        await Sessions.RevokeFamilyAsync(db, familyId, "signed_out_remotely", clock.GetUtcNow(), ct);
        db.PushSubscriptions.RemoveRange(await db.PushSubscriptions.Where(s => s.FamilyId == familyId).ToListAsync(ct));
        db.Audit(caller.UserId, IdentityAuditActions.SessionRevoked, "session", familyId.ToString(), """{"reason":"signed_out_remotely"}""");
        await db.SaveChangesAsync(ct);
        return Results.Json(ApiEnvelope.Ok("That device is signed out."));
    }

    public async Task<IResult> AddPushSubscriptionAsync(Caller caller, Guid? currentSession, PushSubscriptionRequest request, string? userAgent, CancellationToken ct)
    {
        if (!PushServices.IsAllowed(request.Endpoint) || request.Endpoint!.Length > 1000
            || string.IsNullOrWhiteSpace(request.P256dh) || request.P256dh.Length > 200 || string.IsNullOrWhiteSpace(request.Auth) || request.Auth.Length > 100)
            return ApiResults.Validation("That push subscription isn't valid, or isn't from a known push service.");

        var existing = await db.PushSubscriptions.FirstOrDefaultAsync(s => s.Endpoint == request.Endpoint, ct);
        if (existing is not null) db.PushSubscriptions.Remove(existing);
        var subscription = new PushSubscription
        {
            Id = Guid.CreateVersion7(),
            UserId = caller.UserId,
            FamilyId = currentSession,
            Endpoint = request.Endpoint!,
            P256dh = request.P256dh,
            Auth = request.Auth,
            UserAgent = userAgent?.Length > 300 ? userAgent[..300] : userAgent,
            CreatedAtUtc = clock.GetUtcNow(),
        };
        db.PushSubscriptions.Add(subscription);
        db.Audit(caller.UserId, IdentityAuditActions.PushDeviceAdded, "push_device", subscription.Id.ToString(), AuditEntries.Details(new { service = new Uri(subscription.Endpoint).Host }));
        await db.SaveChangesAsync(ct);
        return ApiResults.Ok(new { subscription.Id });
    }

    public async Task<IResult> RemovePushSubscriptionAsync(Caller caller, Guid id, CancellationToken ct)
    {
        var subscription = await db.PushSubscriptions.FirstOrDefaultAsync(s => s.Id == id && s.UserId == caller.UserId, ct);
        if (subscription is null) return ApiResults.NotFound("That device isn't registered for notifications.");
        db.PushSubscriptions.Remove(subscription);
        db.Audit(caller.UserId, IdentityAuditActions.PushDeviceRemoved, "push_device", subscription.Id.ToString());
        await db.SaveChangesAsync(ct);
        return Results.Json(ApiEnvelope.Ok("Push notifications are off on that device."));
    }
}
