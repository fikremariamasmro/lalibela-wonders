using LalibelaWonders.Modules.Identity.Contracts;
using LalibelaWonders.Modules.Identity.Persistence;
using LalibelaWonders.Modules.Identity.Persistence.Entities;

namespace LalibelaWonders.Modules.Identity.Infrastructure;

/// <summary>Turning two-factor on, at first sign-in or from My account: start with a method, then confirm
/// with the first code. Shared by both command handlers; they audit and save.</summary>
internal sealed class TwoFactorSetup(Challenges challenges, TwoFactorSecrets secrets, EmailCodes emailCodes, IdentityOptions options)
{
    /// <summary>The setup answer, or null when that method isn't offered here. For the email method a
    /// code is staged to be sent (<paramref name="emailed"/>).</summary>
    public EnrollResponse? Start(IdentityDbContext db, User user, string? method, string purpose, out bool emailed)
    {
        emailed = false;
        method ??= TwoFactorMethods.Authenticator;
        if (!options.Methods.Contains(method)) return null;
        if (method == TwoFactorMethods.Email)
        {
            emailCodes.Send(db, user);
            emailed = true;
            return new EnrollResponse(method, null, null, challenges.Issue(user.Id, purpose, user.SecurityVersion, TwoFactorMethods.EmailMarker));
        }
        var secret = Totp.NewSecret();
        return new EnrollResponse(method, secret, Totp.OtpAuthUri("Lalibela Wonders", user.Email, secret), challenges.Issue(user.Id, purpose, user.SecurityVersion, secret));
    }

    /// <summary>Checks the first code and, if right, turns two-factor on with that method.</summary>
    public bool Confirm(User user, string secretOrMarker, string? code, DateTimeOffset now)
    {
        if (secretOrMarker == TwoFactorMethods.EmailMarker)
        {
            if (!emailCodes.Verify(user, code)) return false;
            (user.TwoFactorMethod, user.TwoFactorSecret, user.LastTotpStep) = (TwoFactorMethods.Email, null, 0);
        }
        else
        {
            var step = Totp.Verify(secretOrMarker, code ?? "", now, lastAcceptedStep: 0);
            if (step is null) return false;
            (user.TwoFactorMethod, user.TwoFactorSecret, user.LastTotpStep) = (TwoFactorMethods.Authenticator, secrets.Protect(secretOrMarker), step.Value);
        }
        user.TwoFactorEnabledAtUtc = now;
        return true;
    }

    /// <summary>Turns two-factor off (a reset by an admin, or the user where the policy allows).</summary>
    public static void Clear(User user)
    {
        (user.TwoFactorMethod, user.TwoFactorSecret, user.TwoFactorEnabledAtUtc, user.LastTotpStep) = (null, null, null, 0);
        (user.EmailCodeHash, user.EmailCodeExpiresAtUtc) = (null, null);
    }
}
