using LalibelaWonders.Modules.Identity.Persistence;
using LalibelaWonders.Modules.Identity.Persistence.Entities;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Identity.Infrastructure;

/// <summary>Device sessions: revoking one, or every one of a user when their security changes.</summary>
internal static class Sessions
{
    public static async Task RevokeFamilyAsync(IdentityDbContext db, Guid familyId, string reason, DateTimeOffset now, CancellationToken ct)
    {
        foreach (var token in await db.RefreshTokens.Where(t => t.FamilyId == familyId && t.RevokedAtUtc == null).ToListAsync(ct))
        {
            token.RevokedAtUtc = now;
            token.RevokeReason = reason;
        }
    }

    /// <summary>Password, 2FA, role or status changed: every device signs in again; access tokens
    /// still out there expire within their 15 minutes. <paramref name="keepFamily"/> keeps the device that made the change.</summary>
    public static async Task SecurityChangeAsync(IdentityDbContext db, User user, string reason, DateTimeOffset now, CancellationToken ct, Guid? keepFamily = null)
    {
        user.SecurityVersion++;
        user.UpdatedAtUtc = now;
        db.PushSubscriptions.RemoveRange(await db.PushSubscriptions.Where(s => s.UserId == user.Id && s.FamilyId != keepFamily).ToListAsync(ct));
        foreach (var token in await db.RefreshTokens.Where(t => t.UserId == user.Id && t.RevokedAtUtc == null && t.FamilyId != keepFamily).ToListAsync(ct))
        {
            token.RevokedAtUtc = now;
            token.RevokeReason = reason;
        }
    }
}

/// <summary>Invitation and password-reset links: a new one voids older unused ones of the same purpose.</summary>
internal static class OneTimeTokens
{
    public static async Task<string> IssueAsync(IdentityDbContext db, Guid userId, string purpose, TimeSpan lifetime, DateTimeOffset now, CancellationToken ct)
    {
        foreach (var old in await db.OneTimeTokens.Where(t => t.UserId == userId && t.Purpose == purpose && t.UsedAtUtc == null).ToListAsync(ct))
            old.UsedAtUtc = now;
        var value = SecretTokens.New();
        db.OneTimeTokens.Add(new OneTimeToken
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            Purpose = purpose,
            TokenHash = SecretTokens.Hash(value),
            CreatedAtUtc = now,
            ExpiresAtUtc = now + lifetime,
        });
        return value;
    }

    public static async Task<OneTimeToken?> FindUsableAsync(IdentityDbContext db, string? value, string purpose, DateTimeOffset now, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(value) || value.Length > 200) return null;
        var hash = SecretTokens.Hash(value);
        var token = await db.OneTimeTokens.FirstOrDefaultAsync(t => t.TokenHash == hash && t.Purpose == purpose, ct);
        return token is { UsedAtUtc: null } && token.ExpiresAtUtc > now ? token : null;
    }
}

/// <summary>Recovery codes are replaced as a set; the plain codes are returned once.</summary>
internal static class RecoveryCodes
{
    public const int Count = 10;

    public static async Task<IReadOnlyList<string>> ReplaceAsync(IdentityDbContext db, Guid userId, DateTimeOffset now, CancellationToken ct)
    {
        db.RecoveryCodes.RemoveRange(await db.RecoveryCodes.Where(c => c.UserId == userId).ToListAsync(ct));
        var codes = Enumerable.Range(0, Count).Select(_ => SecretTokens.NewRecoveryCode()).ToList();
        db.RecoveryCodes.AddRange(codes.Select(code => new RecoveryCode
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            CodeHash = SecretTokens.Hash(code),
            CreatedAtUtc = now,
        }));
        return codes.Select(c => $"{c[..5]}-{c[5..]}").ToList();
    }
}
