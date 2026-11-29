namespace LalibelaWonders.Modules.Identity.Persistence.Entities;

/// <summary>A single-use code for signing in without the authenticator; only its hash is kept.</summary>
public sealed class RecoveryCode
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string CodeHash { get; set; } = "";
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset? UsedAtUtc { get; set; }
}

/// <summary>One link in a device session's chain of refresh tokens (<see cref="FamilyId"/>).</summary>
public sealed class RefreshToken
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid FamilyId { get; set; }
    public string TokenHash { get; set; } = "";
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset ExpiresAtUtc { get; set; }
    public DateTimeOffset FamilyExpiresAtUtc { get; set; }
    public DateTimeOffset? UsedAtUtc { get; set; }
    public DateTimeOffset? RevokedAtUtc { get; set; }
    public string? RevokeReason { get; set; }
    public string? UserAgent { get; set; }
    public string? IpAddress { get; set; }
}

public static class OneTimeTokenPurposes
{
    public const string Invitation = "invitation";
    public const string PasswordReset = "password_reset";
}

/// <summary>An invitation or password-reset link; only its hash is kept.</summary>
public sealed class OneTimeToken
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string Purpose { get; set; } = "";
    public string TokenHash { get; set; } = "";
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset ExpiresAtUtc { get; set; }
    public DateTimeOffset? UsedAtUtc { get; set; }
}

/// <summary>A device that accepts Web Push for its user.</summary>
public sealed class PushSubscription
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid? FamilyId { get; set; }
    public string Endpoint { get; set; } = "";
    public string P256dh { get; set; } = "";
    public string Auth { get; set; } = "";
    public string? UserAgent { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
}
