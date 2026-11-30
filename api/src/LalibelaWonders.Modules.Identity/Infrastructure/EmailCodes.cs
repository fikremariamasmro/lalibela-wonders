using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using LalibelaWonders.Modules.Identity.Persistence;
using LalibelaWonders.Modules.Identity.Persistence.Entities;

namespace LalibelaWonders.Modules.Identity.Infrastructure;

/// <summary>The second factor by email (docs/modules/identity/domain-model.md): a 6-digit code, kept only
/// as a hash on the user, good for <see cref="IdentityOptions.EmailCodeLifetime"/> and once.</summary>
internal sealed class EmailCodes(IdentityNotifier notifier, IdentityOptions options, TimeProvider clock)
{
    /// <summary>Whether a new code may be sent yet: one a minute, so the button can't flood a mailbox.</summary>
    public bool CanResend(User user) =>
        user.EmailCodeExpiresAtUtc is not { } expires || expires - options.EmailCodeLifetime + options.EmailCodeResendWait <= clock.GetUtcNow();

    /// <summary>Makes a new code (replacing any earlier one) and stages the email. The caller saves.</summary>
    public void Send(IdentityDbContext db, User user)
    {
        var code = RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6", CultureInfo.InvariantCulture);
        user.EmailCodeHash = Hash(user.Id, code);
        user.EmailCodeExpiresAtUtc = clock.GetUtcNow() + options.EmailCodeLifetime;
        notifier.Send(db, IdentityNotifications.SignInCode, user, new()
        {
            ["code"] = code,
            ["minutes"] = ((int)options.EmailCodeLifetime.TotalMinutes).ToString(CultureInfo.InvariantCulture),
        });
    }

    /// <summary>True, and the code used up, when it is the current, unexpired code.</summary>
    public bool Verify(User user, string? code)
    {
        var clean = (code ?? "").Replace(" ", "", StringComparison.Ordinal);
        if (clean.Length != 6 || user.EmailCodeHash is null || !(user.EmailCodeExpiresAtUtc > clock.GetUtcNow())) return false;
        var ok = CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(Hash(user.Id, clean)), Encoding.ASCII.GetBytes(user.EmailCodeHash));
        if (ok) (user.EmailCodeHash, user.EmailCodeExpiresAtUtc) = (null, null);
        return ok;
    }

    private static string Hash(Guid userId, string code) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes($"{userId:N}:{code}")));
}
