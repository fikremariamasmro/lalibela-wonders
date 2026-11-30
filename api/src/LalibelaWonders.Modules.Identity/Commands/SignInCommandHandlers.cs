using LalibelaWonders.Modules.Identity.Contracts;
using LalibelaWonders.Modules.Identity.Infrastructure;
using LalibelaWonders.Modules.Identity.Persistence;
using LalibelaWonders.Modules.Identity.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace LalibelaWonders.Modules.Identity.Commands;

/// <summary>Signing in, the second factor, enrollment, refresh and sign-out, password reset and
/// invitation acceptance (docs/modules/identity/workflows.md). All public: each is rate limited
/// and counts towards the lockout.</summary>
internal sealed class SignInCommandHandlers(
    IdentityDbContext db, Passwords passwords, Challenges challenges, TwoFactorSecrets secrets, TokenIssuer tokens,
    IdentityNotifier notifier, IdentityOptions options, EmailCodes emailCodes, TwoFactorSetup setup, TimeProvider clock, ILogger<SignInCommandHandlers> logger)
{
    private const string Done = "done";

    public async Task<IResult> SignInAsync(SignInRequest request, ClientInfo client, CancellationToken ct)
    {
        var email = request.Email?.Trim() ?? "";
        var password = request.Password ?? "";
        var user = email.Length is > 0 and <= 254
            ? await db.Users.Include(u => u.Roles).FirstOrDefaultAsync(u => u.NormalizedEmail == Emails.Normalize(email), ct)
            : null;
        if (user is null)
        {
            passwords.VerifyDummy(password);
            return IdentityResults.InvalidCredentials();
        }

        var now = clock.GetUtcNow();
        if (!user.IsActive || user.InvitationPending || user.LockedUntilUtc > now)
        {
            passwords.VerifyDummy(password);
            db.Audit(user.Id, IdentityAuditActions.SignInFailed, "user", user.Id.ToString(), """{"reason":"unavailable"}""");
            await db.SaveChangesAsync(ct);
            return IdentityResults.InvalidCredentials();
        }

        if (!passwords.Verify(user, password, out var rehash))
        {
            await RegisterFailureAsync(user, "password", ct);
            return IdentityResults.InvalidCredentials();
        }
        if (rehash)
        {
            user.PasswordHash = passwords.Hash(user, password);
            user.UpdatedAtUtc = now;
            await db.SaveChangesAsync(ct);
        }

        // The policy decides whether a second factor is asked for (off locally, optional on test, required in production).
        if (options.TwoFactor == TwoFactorPolicy.Off || (!user.TwoFactorEnabled && options.TwoFactor == TwoFactorPolicy.Optional))
            return ApiResults.Ok(new SignInStepResponse(Done, null, SignedIn: await CompleteSignInAsync(user, client, "password", ct)));
        if (!user.TwoFactorEnabled)
            return ApiResults.Ok(new SignInStepResponse(ChallengePurposes.Enroll, challenges.Issue(user.Id, ChallengePurposes.Enroll, user.SecurityVersion), Methods: options.Methods));

        var method = user.TwoFactorMethod ?? TwoFactorMethods.Authenticator;
        if (method == TwoFactorMethods.Email)
        {
            emailCodes.Send(db, user);
            db.Audit(user.Id, IdentityAuditActions.SignInCodeSent, "user", user.Id.ToString(), """{"reason":"sign_in"}""");
            await db.SaveChangesAsync(ct);
        }
        return ApiResults.Ok(new SignInStepResponse(ChallengePurposes.TwoFactor, challenges.Issue(user.Id, ChallengePurposes.TwoFactor, user.SecurityVersion), method));
    }

    /// <summary>Another email code for the same sign-in, at most one a minute.</summary>
    public async Task<IResult> ResendCodeAsync(ResendCodeRequest request, CancellationToken ct)
    {
        var challenge = challenges.Read(request.Challenge, ChallengePurposes.TwoFactor);
        if (challenge is null) return IdentityResults.SessionExpired();
        var user = await AvailableUserAsync(challenge.Value.UserId, challenge.Value.SecurityVersion, ct);
        if (user is null || !user.TwoFactorEnabled || user.TwoFactorMethod != TwoFactorMethods.Email) return IdentityResults.SessionExpired();
        if (!emailCodes.CanResend(user)) return Results.Json(ApiEnvelope.Ok("A code was sent less than a minute ago. Check your inbox, or try again shortly."));
        emailCodes.Send(db, user);
        db.Audit(user.Id, IdentityAuditActions.SignInCodeSent, "user", user.Id.ToString(), """{"reason":"resend"}""");
        await db.SaveChangesAsync(ct);
        return Results.Json(ApiEnvelope.Ok("A new code is on its way."));
    }

    public async Task<IResult> TwoFactorAsync(TwoFactorRequest request, ClientInfo client, CancellationToken ct)
    {
        var challenge = challenges.Read(request.Challenge, ChallengePurposes.TwoFactor);
        if (challenge is null) return IdentityResults.SessionExpired();
        var user = await AvailableUserAsync(challenge.Value.UserId, challenge.Value.SecurityVersion, ct);
        if (user is null || !user.TwoFactorEnabled) return IdentityResults.SessionExpired();

        var now = clock.GetUtcNow();
        var usedRecoveryCode = false;
        if (!string.IsNullOrWhiteSpace(request.RecoveryCode))
        {
            var hash = SecretTokens.Hash(SecretTokens.NormalizeRecoveryCode(request.RecoveryCode));
            var code = await db.RecoveryCodes.FirstOrDefaultAsync(c => c.UserId == user.Id && c.CodeHash == hash && c.UsedAtUtc == null, ct);
            if (code is null)
            {
                await RegisterFailureAsync(user, "recovery_code", ct);
                return IdentityResults.InvalidCode();
            }
            code.UsedAtUtc = now;
            usedRecoveryCode = true;
        }
        else if (user.TwoFactorMethod == TwoFactorMethods.Email)
        {
            if (!emailCodes.Verify(user, request.Code))
            {
                await RegisterFailureAsync(user, "email_code", ct);
                return IdentityResults.InvalidEmailCode();
            }
        }
        else
        {
            var step = Totp.Verify(secrets.Unprotect(user.TwoFactorSecret!), request.Code ?? "", now, user.LastTotpStep);
            if (step is null)
            {
                await RegisterFailureAsync(user, "code", ct);
                return IdentityResults.InvalidCode();
            }
            user.LastTotpStep = step.Value;
        }

        var response = await CompleteSignInAsync(user, client, usedRecoveryCode ? "recovery_code" : user.TwoFactorMethod == TwoFactorMethods.Email ? "email_code" : "totp", ct);
        return ApiResults.Ok(response);
    }

    /// <summary>Starts setup with the chosen method. Only the email method saves anything (the code it sends), and that is audited.</summary>
    public async Task<IResult> EnrollAsync(EnrollRequest request, CancellationToken ct)
    {
        var challenge = challenges.Read(request.Challenge, ChallengePurposes.Enroll);
        if (challenge is null) return IdentityResults.SessionExpired();
        var user = await AvailableUserAsync(challenge.Value.UserId, challenge.Value.SecurityVersion, ct);
        if (user is null || user.TwoFactorEnabled) return IdentityResults.SessionExpired();

        var response = setup.Start(db, user, request.Method, ChallengePurposes.EnrollConfirm, out var emailed);
        if (response is null) return ApiResults.Validation($"Choose {string.Join(" or ", options.Methods)}.");
        if (emailed)
        {
            db.Audit(user.Id, IdentityAuditActions.SignInCodeSent, "user", user.Id.ToString(), """{"reason":"setup"}""");
            await db.SaveChangesAsync(ct);
        }
        return ApiResults.Ok(response);
    }

    public async Task<IResult> ConfirmEnrollAsync(EnrollConfirmRequest request, ClientInfo client, CancellationToken ct)
    {
        var challenge = challenges.Read(request.Enrollment, ChallengePurposes.EnrollConfirm);
        if (challenge?.Secret is null) return IdentityResults.SessionExpired();
        var user = await AvailableUserAsync(challenge.Value.UserId, challenge.Value.SecurityVersion, ct);
        if (user is null || user.TwoFactorEnabled) return IdentityResults.SessionExpired();

        var now = clock.GetUtcNow();
        if (!setup.Confirm(user, challenge.Value.Secret, request.Code, now))
        {
            await RegisterFailureAsync(user, "enrollment_code", ct);
            return challenge.Value.Secret == TwoFactorMethods.EmailMarker ? IdentityResults.InvalidEmailCode() : IdentityResults.InvalidCode();
        }
        var codes = await RecoveryCodes.ReplaceAsync(db, user.Id, now, ct);
        db.Audit(user.Id, IdentityAuditActions.TwoFactorEnrolled, "user", user.Id.ToString(), AuditEntries.Details(new { method = user.TwoFactorMethod }));
        notifier.Send(db, IdentityNotifications.TwoFactorChanged, user, new() { ["change"] = "enrolled" });

        var response = await CompleteSignInAsync(user, client, "enrollment", ct);
        return ApiResults.Ok(response with { RecoveryCodes = codes, RecoveryCodesRemaining = codes.Count });
    }

    public async Task<IResult> RefreshAsync(RefreshRequest request, ClientInfo client, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.RefreshToken) || request.RefreshToken.Length > 200) return IdentityResults.SessionExpired();
        var hash = SecretTokens.Hash(request.RefreshToken);
        var token = await db.RefreshTokens.FirstOrDefaultAsync(t => t.TokenHash == hash, ct);
        if (token is null || token.RevokedAtUtc is not null) return IdentityResults.SessionExpired();

        var now = clock.GetUtcNow();
        var user = await db.Users.Include(u => u.Roles).FirstAsync(u => u.Id == token.UserId, ct);
        if (token.UsedAtUtc is not null && now - token.UsedAtUtc.Value <= options.RefreshReuseGrace) return IdentityResults.AlreadyRefreshed();
        if (token.UsedAtUtc is not null)
        {
            // A rotated token came back: it was copied. End that whole device session.
            logger.LogWarning("Refresh token reuse for user {UserId}, session {FamilyId}: revoking the session", user.Id, token.FamilyId);
            await RevokeFamilyAsync(token.FamilyId, "reuse", ct);
            db.Audit(user.Id, IdentityAuditActions.SessionReuseDetected, "session", token.FamilyId.ToString());
            notifier.Send(db, IdentityNotifications.SessionRevokedReuse, user, new() { ["device"] = token.UserAgent ?? "" });
            await db.SaveChangesAsync(ct);
            return IdentityResults.SessionExpired();
        }
        if (token.ExpiresAtUtc <= now || token.FamilyExpiresAtUtc <= now || !user.IsActive) return IdentityResults.SessionExpired();

        token.UsedAtUtc = now;
        var issued = tokens.Issue(db, user, client, previous: token);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return IdentityResults.SessionExpired();
        }
        return ApiResults.Ok(issued);
    }

    public async Task<IResult> SignOutAsync(RefreshRequest request, CancellationToken ct)
    {
        if (!string.IsNullOrWhiteSpace(request.RefreshToken) && request.RefreshToken.Length <= 200)
        {
            var hash = SecretTokens.Hash(request.RefreshToken);
            var token = await db.RefreshTokens.FirstOrDefaultAsync(t => t.TokenHash == hash, ct);
            if (token is not null && token.RevokedAtUtc is null)
            {
                await RevokeFamilyAsync(token.FamilyId, "sign_out", ct);
                db.PushSubscriptions.RemoveRange(await db.PushSubscriptions.Where(s => s.FamilyId == token.FamilyId).ToListAsync(ct));
                db.Audit(token.UserId, IdentityAuditActions.SessionRevoked, "session", token.FamilyId.ToString(), """{"reason":"sign_out"}""");
                await db.SaveChangesAsync(ct);
            }
        }
        return Results.Json(ApiEnvelope.Ok("Signed out."));
    }

    public async Task<IResult> RequestPasswordResetAsync(PasswordResetRequest request, CancellationToken ct)
    {
        var accepted = Results.Json(ApiEnvelope.Ok("If that email has an account, a reset link is on its way."), statusCode: StatusCodes.Status202Accepted);
        if (!Emails.IsValid(request.Email)) return accepted;
        var user = await db.Users.FirstOrDefaultAsync(u => u.NormalizedEmail == Emails.Normalize(request.Email!), ct);
        if (user is null || !user.IsActive || user.InvitationPending) return accepted;

        var token = await OneTimeTokens.IssueAsync(db, user.Id, OneTimeTokenPurposes.PasswordReset, options.PasswordResetLifetime, clock.GetUtcNow(), ct);
        db.Audit(null, IdentityAuditActions.PasswordResetRequested, "user", user.Id.ToString());
        notifier.Send(db, IdentityNotifications.PasswordReset, user, new()
        {
            ["link"] = notifier.AdminUrl($"/reset-password?token={Uri.EscapeDataString(token)}"),
            ["expiresInMinutes"] = ((int)options.PasswordResetLifetime.TotalMinutes).ToString(System.Globalization.CultureInfo.InvariantCulture),
        });
        await db.SaveChangesAsync(ct);
        return accepted;
    }

    public async Task<IResult> CompletePasswordResetAsync(PasswordResetCompleteRequest request, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var token = await OneTimeTokens.FindUsableAsync(db, request.Token, OneTimeTokenPurposes.PasswordReset, now, ct);
        if (token is null) return IdentityResults.LinkInvalid();
        var user = await db.Users.FirstAsync(u => u.Id == token.UserId, ct);
        if (PasswordPolicy.Problem(request.NewPassword, user.Email) is { } problem)
            return ApiResults.Validation(problem, new Dictionary<string, string[]> { ["newPassword"] = [problem] });

        token.UsedAtUtc = now;
        user.PasswordHash = passwords.Hash(user, request.NewPassword!);
        user.FailedAttempts = 0;
        user.LockedUntilUtc = null;
        await SecurityChangeAsync(user, "password_reset", ct);
        db.Audit(user.Id, IdentityAuditActions.PasswordReset, "user", user.Id.ToString());
        notifier.Send(db, IdentityNotifications.PasswordChanged, user, new() { ["change"] = "reset" });
        await db.SaveChangesAsync(ct);
        return Results.Json(ApiEnvelope.Ok("Your password is changed. Sign in with the new one."));
    }

    public async Task<IResult> AcceptInvitationAsync(AcceptInvitationRequest request, ClientInfo client, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var token = await OneTimeTokens.FindUsableAsync(db, request.Token, OneTimeTokenPurposes.Invitation, now, ct);
        if (token is null) return IdentityResults.LinkInvalid();
        var user = await db.Users.FirstAsync(u => u.Id == token.UserId, ct);
        if (!user.InvitationPending) return IdentityResults.LinkInvalid();
        if (PasswordPolicy.Problem(request.Password, user.Email) is { } problem)
            return ApiResults.Validation(problem, new Dictionary<string, string[]> { ["password"] = [problem] });

        token.UsedAtUtc = now;
        user.PasswordHash = passwords.Hash(user, request.Password!);
        user.InvitationPending = false;
        user.IsActive = true;
        user.UpdatedAtUtc = now;
        db.Audit(user.Id, IdentityAuditActions.InvitationAccepted, "user", user.Id.ToString());
        await db.SaveChangesAsync(ct);
        if (options.TwoFactor != TwoFactorPolicy.Required)
            return ApiResults.Ok(new SignInStepResponse(Done, null, SignedIn: await CompleteSignInAsync(user, client, "invitation", ct)));
        return ApiResults.Ok(new SignInStepResponse(ChallengePurposes.Enroll, challenges.Issue(user.Id, ChallengePurposes.Enroll, user.SecurityVersion), Methods: options.Methods));
    }

    private async Task<User?> AvailableUserAsync(Guid userId, int securityVersion, CancellationToken ct)
    {
        var user = await db.Users.Include(u => u.Roles).FirstOrDefaultAsync(u => u.Id == userId, ct);
        return user is { IsActive: true, InvitationPending: false } && user.SecurityVersion == securityVersion && !(user.LockedUntilUtc > clock.GetUtcNow())
            ? user
            : null;
    }

    private async Task<SignedInResponse> CompleteSignInAsync(User user, ClientInfo client, string method, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var since = now - options.NewDeviceWindow;
        var knownDevice = await db.RefreshTokens.AnyAsync(t => t.UserId == user.Id && t.CreatedAtUtc >= since && t.UserAgent == client.UserAgent, ct);
        if (!knownDevice && user.LastSignInAtUtc is not null)
            notifier.Send(db, IdentityNotifications.NewDeviceLogin, user, new() { ["device"] = client.UserAgent ?? "", ["ip"] = client.IpAddress ?? "" });

        user.FailedAttempts = 0;
        user.LockedUntilUtc = null;
        user.LastSignInAtUtc = now;
        user.UpdatedAtUtc = now;
        var issued = tokens.Issue(db, user, client);
        db.Audit(user.Id, IdentityAuditActions.SignInSucceeded, "user", user.Id.ToString(), $$"""{"method":"{{method}}"}""");
        await db.SaveChangesAsync(ct);
        var remaining = await db.RecoveryCodes.CountAsync(c => c.UserId == user.Id && c.UsedAtUtc == null, ct);
        return new SignedInResponse(issued, remaining);
    }

    private async Task RegisterFailureAsync(User user, string reason, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        user.FailedAttempts++;
        db.Audit(user.Id, IdentityAuditActions.SignInFailed, "user", user.Id.ToString(), $$"""{"reason":"{{reason}}"}""");
        if (user.FailedAttempts >= options.LockoutThreshold)
        {
            user.LockedUntilUtc = now + options.LockoutDuration;
            user.FailedAttempts = 0;
            db.Audit(user.Id, IdentityAuditActions.AccountLocked, "user", user.Id.ToString());
            notifier.Send(db, IdentityNotifications.AccountLocked, user, new()
            {
                ["minutes"] = ((int)options.LockoutDuration.TotalMinutes).ToString(System.Globalization.CultureInfo.InvariantCulture),
            });
        }
        user.UpdatedAtUtc = now;
        await db.SaveChangesAsync(ct);
    }

    private Task RevokeFamilyAsync(Guid familyId, string reason, CancellationToken ct) => Sessions.RevokeFamilyAsync(db, familyId, reason, clock.GetUtcNow(), ct);

    private Task SecurityChangeAsync(User user, string reason, CancellationToken ct) => Sessions.SecurityChangeAsync(db, user, reason, clock.GetUtcNow(), ct);
}
