using LalibelaWonders.Modules.Identity.Contracts;
using LalibelaWonders.Modules.Identity.Infrastructure;
using LalibelaWonders.Modules.Identity.Persistence;
using LalibelaWonders.Modules.Identity.Persistence.Entities;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Identity.Commands;

/// <summary>Managing the staff: invitations, roles, deactivation, 2FA reset. Every action needs
/// <see cref="IdentityPermissionCodes.UserManage"/>; nobody can lock themselves out, and the last
/// active Admin always stays.</summary>
internal sealed class TeamCommandHandlers(IdentityDbContext db, IdentityNotifier notifier, IdentityOptions options, TimeProvider clock)
{
    public async Task<IResult> InviteAsync(Caller caller, InviteRequest request, CancellationToken ct)
    {
        if (!caller.HasPermission(IdentityPermissionCodes.UserManage)) return ApiResults.Forbidden();
        var errors = new Dictionary<string, string[]>();
        var email = request.Email?.Trim() ?? "";
        var name = request.FullName?.Trim() ?? "";
        if (!Emails.IsValid(email)) errors["email"] = ["Enter a valid email address."];
        if (name.Length is 0 or > 120) errors["fullName"] = ["Enter a name of up to 120 characters."];
        if (RolesProblem(request.Roles) is { } rolesProblem) errors["roles"] = [rolesProblem];
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);
        if (await db.Users.AnyAsync(u => u.NormalizedEmail == Emails.Normalize(email), ct)) return ApiResults.Conflict("Someone with that email is already on the team.");

        var now = clock.GetUtcNow();
        var user = new User
        {
            Id = Guid.CreateVersion7(),
            Email = email,
            NormalizedEmail = Emails.Normalize(email),
            FullName = name,
            IsActive = false,
            InvitationPending = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            Roles = request.Roles!.Distinct(StringComparer.Ordinal).Select(r => new UserRole { RoleCode = r }).ToList(),
        };
        db.Users.Add(user);
        await SendInvitationAsync(user, caller, now, ct);
        db.Audit(caller.UserId, IdentityAuditActions.UserInvited, "user", user.Id.ToString(), $$"""{"roles":{{System.Text.Json.JsonSerializer.Serialize(user.RoleCodes)}}}""");
        await db.SaveChangesAsync(ct);
        return Results.Json(ApiEnvelope<StaffUserResponse>.Ok(StaffViews.From(user), "Invitation sent."), statusCode: StatusCodes.Status201Created);
    }

    public async Task<IResult> ResendInvitationAsync(Caller caller, Guid userId, CancellationToken ct)
    {
        if (!caller.HasPermission(IdentityPermissionCodes.UserManage)) return ApiResults.Forbidden();
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return ApiResults.NotFound("That user doesn't exist.");
        if (!user.InvitationPending) return ApiResults.Conflict("That user has already accepted their invitation.");
        await SendInvitationAsync(user, caller, clock.GetUtcNow(), ct);
        db.Audit(caller.UserId, IdentityAuditActions.InvitationResent, "user", user.Id.ToString());
        await db.SaveChangesAsync(ct);
        return Results.Json(ApiEnvelope.Ok("A new invitation is on its way; the old link no longer works."));
    }

    public async Task<IResult> SetRolesAsync(Caller caller, Guid userId, SetRolesRequest request, CancellationToken ct)
    {
        if (!caller.HasPermission(IdentityPermissionCodes.UserManage)) return ApiResults.Forbidden();
        if (RolesProblem(request.Roles) is { } problem) return ApiResults.Validation(problem, new Dictionary<string, string[]> { ["roles"] = [problem] });
        var user = await db.Users.Include(u => u.Roles).FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return ApiResults.NotFound("That user doesn't exist.");

        var roles = request.Roles!.Distinct(StringComparer.Ordinal).ToList();
        var losesAdmin = user.RoleCodes.Contains(Roles.Admin) && !roles.Contains(Roles.Admin);
        if (losesAdmin && user.Id == caller.UserId) return ApiResults.Validation("You can't remove your own Admin role. Ask another admin.");
        if (losesAdmin && user.IsActive && await IsLastActiveAdminAsync(user.Id, ct)) return ApiResults.Validation("This is the last active admin. Make someone else an admin first.");

        var before = user.RoleCodes.Order(StringComparer.Ordinal).ToList();
        user.Roles.Clear();
        user.Roles.AddRange(roles.Select(r => new UserRole { UserId = user.Id, RoleCode = r }));
        await Sessions.SecurityChangeAsync(db, user, "roles_changed", clock.GetUtcNow(), ct);
        db.Audit(caller.UserId, IdentityAuditActions.RolesChanged, "user", user.Id.ToString(),
            $$"""{"before":{{System.Text.Json.JsonSerializer.Serialize(before)}},"after":{{System.Text.Json.JsonSerializer.Serialize(roles.Order(StringComparer.Ordinal))}}}""");
        await db.SaveChangesAsync(ct);
        return ApiResults.Ok(StaffViews.From(user), "Roles updated. They take effect at the user's next sign-in.");
    }

    public async Task<IResult> DeactivateAsync(Caller caller, Guid userId, CancellationToken ct)
    {
        if (!caller.HasPermission(IdentityPermissionCodes.UserManage)) return ApiResults.Forbidden();
        if (userId == caller.UserId) return ApiResults.Validation("You can't deactivate your own account.");
        var user = await db.Users.Include(u => u.Roles).FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return ApiResults.NotFound("That user doesn't exist.");
        if (!user.IsActive && !user.InvitationPending) return ApiResults.Ok(StaffViews.From(user), "Already deactivated.");
        if (user.RoleCodes.Contains(Roles.Admin) && await IsLastActiveAdminAsync(user.Id, ct)) return ApiResults.Validation("This is the last active admin. Make someone else an admin first.");

        user.IsActive = false;
        user.InvitationPending = false;
        await Sessions.SecurityChangeAsync(db, user, "deactivated", clock.GetUtcNow(), ct);
        foreach (var token in await db.OneTimeTokens.Where(t => t.UserId == user.Id && t.UsedAtUtc == null).ToListAsync(ct)) token.UsedAtUtc = clock.GetUtcNow();
        db.Audit(caller.UserId, IdentityAuditActions.UserDeactivated, "user", user.Id.ToString());
        await db.SaveChangesAsync(ct);
        return ApiResults.Ok(StaffViews.From(user), "Deactivated. Every device is signed out.");
    }

    public async Task<IResult> ReactivateAsync(Caller caller, Guid userId, CancellationToken ct)
    {
        if (!caller.HasPermission(IdentityPermissionCodes.UserManage)) return ApiResults.Forbidden();
        var user = await db.Users.Include(u => u.Roles).FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return ApiResults.NotFound("That user doesn't exist.");
        if (string.IsNullOrEmpty(user.PasswordHash)) return ApiResults.Validation("This user never accepted their invitation. Invite them again instead.");
        user.IsActive = true;
        user.FailedAttempts = 0;
        user.LockedUntilUtc = null;
        user.UpdatedAtUtc = clock.GetUtcNow();
        db.Audit(caller.UserId, IdentityAuditActions.UserReactivated, "user", user.Id.ToString());
        await db.SaveChangesAsync(ct);
        return ApiResults.Ok(StaffViews.From(user), "Reactivated.");
    }

    public async Task<IResult> ResetTwoFactorAsync(Caller caller, Guid userId, CancellationToken ct)
    {
        if (!caller.HasPermission(IdentityPermissionCodes.UserManage)) return ApiResults.Forbidden();
        if (userId == caller.UserId) return ApiResults.Validation("You can't reset your own two-factor here. Use a recovery code, or ask another admin.");
        var user = await db.Users.Include(u => u.Roles).FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return ApiResults.NotFound("That user doesn't exist.");

        var now = clock.GetUtcNow();
        user.TwoFactorSecret = null;
        user.TwoFactorEnabledAtUtc = null;
        user.LastTotpStep = 0;
        db.RecoveryCodes.RemoveRange(await db.RecoveryCodes.Where(c => c.UserId == user.Id).ToListAsync(ct));
        await Sessions.SecurityChangeAsync(db, user, "2fa_reset", now, ct);
        db.Audit(caller.UserId, IdentityAuditActions.TwoFactorReset, "user", user.Id.ToString());
        notifier.Send(db, IdentityNotifications.TwoFactorChanged, user, new() { ["change"] = "reset", ["by"] = caller.Name });
        await db.SaveChangesAsync(ct);
        return ApiResults.Ok(StaffViews.From(user), "Two-factor is reset. They set it up again at their next sign-in.");
    }

    private async Task SendInvitationAsync(User user, Caller inviter, DateTimeOffset now, CancellationToken ct)
    {
        var token = await OneTimeTokens.IssueAsync(db, user.Id, OneTimeTokenPurposes.Invitation, options.InvitationLifetime, now, ct);
        notifier.Send(db, IdentityNotifications.Invitation, user, new()
        {
            ["link"] = notifier.AdminUrl($"/invitation?token={Uri.EscapeDataString(token)}"),
            ["invitedBy"] = inviter.Name,
            ["expiresInHours"] = ((int)options.InvitationLifetime.TotalHours).ToString(System.Globalization.CultureInfo.InvariantCulture),
        });
    }

    private Task<bool> IsLastActiveAdminAsync(Guid userId, CancellationToken ct) =>
        db.Users.Where(u => u.IsActive && u.Id != userId).AllAsync(u => !u.Roles.Any(r => r.RoleCode == Roles.Admin), ct);

    private static string? RolesProblem(IReadOnlyList<string>? roles)
    {
        if (roles is null || roles.Count == 0) return "Choose at least one role.";
        if (roles.Count > Roles.All.Count) return "Too many roles.";
        var unknown = roles.Where(r => !Roles.IsKnown(r)).ToList();
        return unknown.Count > 0 ? $"Unknown role: {string.Join(", ", unknown.Take(3))}." : null;
    }
}
