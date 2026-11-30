using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;

namespace LalibelaWonders.Modules.Identity;

public static class IdentityPermissionCodes
{
    public const string UserView = "identity.user.view";
    public const string UserManage = "identity.user.manage";
}

/// <summary>Identity's permission codes (docs/modules/identity/permissions.md). Admin holds every code.</summary>
internal sealed class IdentityPermissions : IPermissionCatalog
{
    public IEnumerable<PermissionDefinition> Permissions =>
    [
        new(IdentityPermissionCodes.UserView, "See the staff list and each user's roles and status", Sensitive: false),
        new(IdentityPermissionCodes.UserManage, "Invite staff, change roles, deactivate and reset two-factor", Sensitive: true),
    ];
}

/// <summary>Notification event codes Identity raises (docs/modules/identity/workflows.md#notifications-raised).</summary>
public static class IdentityNotifications
{
    public const string Invitation = "identity.invitation";
    public const string PasswordReset = "identity.password_reset";
    public const string PasswordChanged = "identity.password_changed";
    public const string TwoFactorChanged = "identity.2fa_changed";
    public const string NewDeviceLogin = "identity.new_device_login";
    public const string AccountLocked = "identity.account_locked";
    public const string SessionRevokedReuse = "identity.session_revoked_reuse";
    public const string SignInCode = "identity.sign_in_code";
}

public static class IdentityAuditActions
{
    public const string UserInvited = "identity.user.invited";
    public const string InvitationResent = "identity.invitation.resent";
    public const string InvitationAccepted = "identity.invitation.accepted";
    public const string RolesChanged = "identity.user.roles_changed";
    public const string UserDeactivated = "identity.user.deactivated";
    public const string UserReactivated = "identity.user.reactivated";
    public const string TwoFactorEnrolled = "identity.2fa.enrolled";
    public const string TwoFactorReset = "identity.2fa.reset";
    public const string TwoFactorDisabled = "identity.2fa.disabled";
    public const string SignInCodeSent = "identity.sign_in.code_sent";
    public const string RecoveryCodesRegenerated = "identity.recovery_codes.regenerated";
    public const string PasswordChanged = "identity.password.changed";
    public const string PasswordReset = "identity.password.reset";
    public const string PasswordResetRequested = "identity.password.reset_requested";
    public const string SignInSucceeded = "identity.sign_in.succeeded";
    public const string SignInFailed = "identity.sign_in.failed";
    public const string AccountLocked = "identity.account.locked";
    public const string SessionRevoked = "identity.session.revoked";
    public const string SessionReuseDetected = "identity.session.reuse_detected";
    public const string UserBootstrapped = "identity.user.bootstrapped";
    public const string PushDeviceAdded = "identity.push_device.added";
    public const string PushDeviceRemoved = "identity.push_device.removed";
}

/// <summary>What each of Identity's audit actions means (docs/modules/audit/domain-model.md).</summary>
internal sealed class IdentityAuditCatalog : IAuditActionCatalog
{
    public IEnumerable<AuditActionDefinition> Actions =>
    [
        new(IdentityAuditActions.UserInvited, "Invited a staff member", AuditOutcome.Success),
        new(IdentityAuditActions.InvitationResent, "Sent an invitation again", AuditOutcome.Change),
        new(IdentityAuditActions.InvitationAccepted, "Accepted an invitation", AuditOutcome.Success),
        new(IdentityAuditActions.RolesChanged, "Changed a staff member's roles", AuditOutcome.Change),
        new(IdentityAuditActions.UserDeactivated, "Deactivated a staff member", AuditOutcome.Warning),
        new(IdentityAuditActions.UserReactivated, "Reactivated a staff member", AuditOutcome.Success),
        new(IdentityAuditActions.TwoFactorEnrolled, "Set up two-factor sign-in", AuditOutcome.Success),
        new(IdentityAuditActions.TwoFactorReset, "Reset a staff member's two-factor sign-in", AuditOutcome.Warning),
        new(IdentityAuditActions.TwoFactorDisabled, "Turned off their two-factor sign-in", AuditOutcome.Warning),
        new(IdentityAuditActions.SignInCodeSent, "Was emailed a sign-in code", AuditOutcome.Change),
        new(IdentityAuditActions.RecoveryCodesRegenerated, "Made new recovery codes", AuditOutcome.Change),
        new(IdentityAuditActions.PasswordChanged, "Changed their password", AuditOutcome.Change),
        new(IdentityAuditActions.PasswordResetRequested, "Asked for a password reset link", AuditOutcome.Change),
        new(IdentityAuditActions.PasswordReset, "Set a new password from a reset link", AuditOutcome.Warning),
        new(IdentityAuditActions.SignInSucceeded, "Signed in", AuditOutcome.Success),
        new(IdentityAuditActions.SignInFailed, "Failed to sign in", AuditOutcome.Critical),
        new(IdentityAuditActions.AccountLocked, "Account locked after repeated failures", AuditOutcome.Critical),
        new(IdentityAuditActions.SessionRevoked, "Ended a device session", AuditOutcome.Change),
        new(IdentityAuditActions.SessionReuseDetected, "Ended a session whose sign-in was copied", AuditOutcome.Critical),
        new(IdentityAuditActions.UserBootstrapped, "Created the first admin", AuditOutcome.Success),
        new(IdentityAuditActions.PushDeviceAdded, "Turned on notifications on a device", AuditOutcome.Change),
        new(IdentityAuditActions.PushDeviceRemoved, "Turned off notifications on a device", AuditOutcome.Change),
    ];
}
