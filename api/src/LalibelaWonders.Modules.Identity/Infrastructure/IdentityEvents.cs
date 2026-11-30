using LalibelaWonders.Shared.Notifications;

namespace LalibelaWonders.Modules.Identity.Infrastructure;

/// <summary>Identity's notifications (docs/modules/identity/workflows.md#notifications-raised). All
/// are security or account messages, so all are mandatory: nobody can turn them off.</summary>
internal sealed class IdentityEvents : INotificationCatalog
{
    private static Dictionary<string, bool> On(params string[] channels) => channels.ToDictionary(c => c, _ => true);

    private static Dictionary<string, NotificationTexts> En(string subject, string title, string body, string? action = null) =>
        new() { ["en"] = new NotificationTexts(subject, title, body, action) };

    public IEnumerable<NotificationEventDefinition> Events =>
    [
        new(IdentityNotifications.Invitation, "An invitation to join the admin",
            On(NotificationChannels.Email), ["name", "email", "link", "invitedBy", "expiresInHours"],
            En("You're invited to the Lalibela Wonders admin", "Join the Lalibela Wonders team",
                "Hello {{name}},\n\n{{invitedBy}} has invited you to the Lalibela Wonders admin. Choose a password and set up two-factor sign-in to get started.\n\nThe link works for {{expiresInHours}} hours and only once.",
                "Accept the invitation"),
            Mandatory: true, Sensitive: true, LinkField: "link"),
        new(IdentityNotifications.PasswordReset, "A link to choose a new password",
            On(NotificationChannels.Email), ["name", "email", "link", "expiresInMinutes"],
            En("Reset your Lalibela Wonders password", "Choose a new password",
                "Hello {{name}},\n\nSomeone asked to reset the password of your Lalibela Wonders admin account. If it was you, choose a new password with the button below. The link works for {{expiresInMinutes}} minutes and only once.\n\nIf it wasn't you, ignore this email: your password stays as it is.",
                "Choose a new password"),
            Mandatory: true, Sensitive: true, LinkField: "link"),
        new(IdentityNotifications.SignInCode, "A 6-digit code to sign in or confirm two-factor",
            On(NotificationChannels.Email), ["name", "email", "code", "minutes"],
            En("Your Lalibela Wonders sign-in code: {{code}}", "Your sign-in code",
                "Hello {{name}},\n\nYour code is {{code}}. It works for {{minutes}} minutes and only once.\n\nIf you didn't just try to sign in to the Lalibela Wonders admin, someone knows your password: change it and tell an admin."),
            Mandatory: true, Sensitive: true),
        new(IdentityNotifications.PasswordChanged, "Your password was changed",
            On(NotificationChannels.Email, NotificationChannels.InApp), ["name", "email", "change"],
            En("Your Lalibela Wonders password was changed", "Your password was changed",
                "Hello {{name}},\n\nThe password of your admin account was just changed, and your other devices were signed out.\n\nIf you didn't do this, reset your password now and tell an admin."),
            Mandatory: true),
        new(IdentityNotifications.TwoFactorChanged, "Two-factor sign-in was set up or reset",
            On(NotificationChannels.Email, NotificationChannels.InApp), ["name", "email", "change", "by"],
            En("Two-factor sign-in changed on your account", "Two-factor sign-in changed",
                "Hello {{name}},\n\nTwo-factor sign-in on your admin account was just set up or reset.\n\nIf you didn't expect this, tell an admin straight away."),
            Mandatory: true),
        new(IdentityNotifications.NewDeviceLogin, "A sign-in from a new device",
            On(NotificationChannels.Email, NotificationChannels.InApp, NotificationChannels.Push), ["name", "email", "device", "ip"],
            En("New sign-in to your Lalibela Wonders account", "New sign-in on another device",
                "Your admin account was just signed in on a device we haven't seen before: {{device}} ({{ip}}).\n\nIf this wasn't you, change your password and sign that device out from My account."),
            Mandatory: true),
        new(IdentityNotifications.AccountLocked, "Too many failed sign-ins locked the account",
            On(NotificationChannels.Email), ["name", "email", "minutes"],
            En("Your Lalibela Wonders account is locked for a while", "Your account is locked",
                "Hello {{name}},\n\nAfter several failed sign-in attempts, your admin account is locked for {{minutes}} minutes.\n\nIf these attempts weren't you, reset your password once the lock ends and tell an admin."),
            Mandatory: true),
        new(IdentityNotifications.SessionRevokedReuse, "A device session was ended because its sign-in was copied",
            On(NotificationChannels.Email, NotificationChannels.InApp, NotificationChannels.Push), ["name", "email", "device"],
            En("We signed out one of your devices", "A device was signed out for safety",
                "A sign-in of your admin account on {{device}} was used in a way that suggests it was copied, so we signed that device out.\n\nSign in again there. If this keeps happening, change your password and tell an admin."),
            Mandatory: true),
    ];
}
