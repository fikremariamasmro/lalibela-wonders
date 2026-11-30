using System.Text.Json;
using Microsoft.AspNetCore.DataProtection;

namespace LalibelaWonders.Modules.Identity.Infrastructure;

public static class ChallengePurposes
{
    public const string TwoFactor = "two-factor";
    public const string Enroll = "enroll";
    public const string EnrollConfirm = "enroll-confirm";

    /// <summary>Turning two-factor on from My account, already signed in.</summary>
    public const string AccountEnroll = "account-enroll";
}

public static class TwoFactorMethods
{
    public const string Authenticator = "authenticator";
    public const string Email = "email";

    /// <summary>What an enrollment challenge carries for the email method, in place of a TOTP secret.</summary>
    public const string EmailMarker = "email";
}

/// <summary>The short-lived step between a correct password and the second factor, and between
/// showing a new TOTP secret and confirming it. Not stored: an encrypted, time-limited payload the
/// client hands back. Bound to the user's security version, so a password reset voids it.</summary>
internal sealed class Challenges(IDataProtectionProvider protection, IdentityOptions options)
{
    private sealed record Payload(Guid UserId, string Purpose, int SecurityVersion, string? Secret);

    private readonly ITimeLimitedDataProtector protector = protection.CreateProtector("LalibelaWonders.Identity.Challenge.v1").ToTimeLimitedDataProtector();

    public string Issue(Guid userId, string purpose, int securityVersion, string? secret = null) =>
        protector.Protect(JsonSerializer.Serialize(new Payload(userId, purpose, securityVersion, secret)), options.ChallengeLifetime);

    public (Guid UserId, int SecurityVersion, string? Secret)? Read(string? challenge, string purpose)
    {
        if (string.IsNullOrWhiteSpace(challenge) || challenge.Length > 4000) return null;
        try
        {
            var payload = JsonSerializer.Deserialize<Payload>(protector.Unprotect(challenge));
            return payload is not null && payload.Purpose == purpose ? (payload.UserId, payload.SecurityVersion, payload.Secret) : null;
        }
        catch (System.Security.Cryptography.CryptographicException)
        {
            return null; // expired, tampered or from another key ring
        }
    }
}

/// <summary>Encrypts the stored TOTP secret.</summary>
internal sealed class TwoFactorSecrets(IDataProtectionProvider protection)
{
    private readonly IDataProtector protector = protection.CreateProtector("LalibelaWonders.Identity.TotpSecret.v1");

    public string Protect(string secretBase32) => protector.Protect(secretBase32);

    public string Unprotect(string stored) => protector.Unprotect(stored);
}
