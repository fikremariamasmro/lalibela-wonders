using LalibelaWonders.Modules.Identity.Contracts;
using LalibelaWonders.Modules.Identity.Infrastructure;
using LalibelaWonders.Modules.Identity.Persistence;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Identity.Queries;

/// <summary>The signed-in user's own profile and device sessions.</summary>
internal sealed class AccountQueryHandlers(IdentityDbContext db, PermissionResolver permissions, IdentityOptions options, TimeProvider clock)
{
    public async Task<IResult> MeAsync(Caller caller, CancellationToken ct)
    {
        var user = await db.Users.AsNoTracking().Include(u => u.Roles).FirstOrDefaultAsync(u => u.Id == caller.UserId && u.IsActive, ct);
        if (user is null) return ApiResults.Unauthorized();
        var remaining = await db.RecoveryCodes.CountAsync(c => c.UserId == user.Id && c.UsedAtUtc == null, ct);
        var roles = user.RoleCodes.Order(StringComparer.Ordinal).ToList();
        return ApiResults.Ok(new MeResponse(user.Id, user.Email, user.FullName, roles, permissions.For(roles), user.TwoFactorEnabled, remaining, user.LastSignInAtUtc,
            user.TwoFactorEnabled ? user.TwoFactorMethod ?? TwoFactorMethods.Authenticator : null, options.TwoFactor.ToString().ToLowerInvariant(), options.Methods));
    }

    public async Task<IResult> SessionsAsync(Caller caller, Guid? currentSession, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var tokens = await db.RefreshTokens.AsNoTracking()
            .Where(t => t.UserId == caller.UserId && t.RevokedAtUtc == null && t.FamilyExpiresAtUtc > now)
            .Select(t => new { t.FamilyId, t.UserAgent, t.IpAddress, t.CreatedAtUtc, t.ExpiresAtUtc, t.UsedAtUtc })
            .ToListAsync(ct);
        var sessions = tokens
            .GroupBy(t => t.FamilyId)
            .Where(g => g.Any(t => t.UsedAtUtc == null && t.ExpiresAtUtc > now))
            .Select(g =>
            {
                var latest = g.MaxBy(t => t.CreatedAtUtc)!;
                return new SessionResponse(g.Key, latest.UserAgent, latest.IpAddress, g.Min(t => t.CreatedAtUtc), latest.CreatedAtUtc, g.Key == currentSession);
            })
            .OrderByDescending(s => s.LastUsedAtUtc)
            .ToList();
        return ApiResults.Ok(sessions);
    }
}
