namespace LalibelaWonders.Modules.Identity.Persistence.Entities;

/// <summary>A staff member who signs in to the admin (docs/modules/identity/domain-model.md).</summary>
public sealed class User
{
    public Guid Id { get; set; }
    public string Email { get; set; } = "";
    public string NormalizedEmail { get; set; } = "";
    public string FullName { get; set; } = "";

    /// <summary>Empty until an invitation is accepted: nothing verifies against it.</summary>
    public string PasswordHash { get; set; } = "";
    public bool IsActive { get; set; }
    public bool InvitationPending { get; set; }

    /// <summary>The TOTP secret, encrypted with Data Protection; null until enrolled.</summary>
    public string? TwoFactorSecret { get; set; }
    public DateTimeOffset? TwoFactorEnabledAtUtc { get; set; }

    /// <summary>The last TOTP time step accepted, so a code can't be used twice.</summary>
    public long LastTotpStep { get; set; }
    public int FailedAttempts { get; set; }
    public DateTimeOffset? LockedUntilUtc { get; set; }

    /// <summary>Raised on password, 2FA, role and status changes; access tokens carry it.</summary>
    public int SecurityVersion { get; set; }
    public DateTimeOffset? LastSignInAtUtc { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public uint Version { get; set; }

    public List<UserRole> Roles { get; set; } = [];

    public bool TwoFactorEnabled => TwoFactorEnabledAtUtc is not null && TwoFactorSecret is not null;

    public IEnumerable<string> RoleCodes => Roles.Select(r => r.RoleCode);
}

public sealed class UserRole
{
    public Guid UserId { get; set; }
    public string RoleCode { get; set; } = "";
}
