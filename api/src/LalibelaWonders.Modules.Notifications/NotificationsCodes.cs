using LalibelaWonders.Shared.Auth;

namespace LalibelaWonders.Modules.Notifications;

public static class NotificationsPermissionCodes
{
    public const string DeliveryView = "notifications.delivery.view";
    public const string DeliveryManage = "notifications.delivery.manage";
}

internal sealed class NotificationsPermissions : IPermissionCatalog
{
    public IEnumerable<PermissionDefinition> Permissions =>
    [
        new(NotificationsPermissionCodes.DeliveryView, "See the delivery log of emails and push messages", Sensitive: true),
        new(NotificationsPermissionCodes.DeliveryManage, "Retry failed deliveries and send test emails", Sensitive: false),
    ];
}

public static class NotificationsAuditActions
{
    public const string PreferencesChanged = "notifications.preferences.changed";
    public const string DeliveryRetried = "notifications.delivery.retried";
    public const string TestEmailSent = "notifications.test_email.sent";
}

/// <summary>The module's own event: a test email an admin sends to check the mail settings.</summary>
public static class NotificationsEvents
{
    public const string TestEmail = "notifications.test_email";
}
