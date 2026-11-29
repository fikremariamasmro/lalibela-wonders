using LalibelaWonders.Shared.Notifications;

namespace LalibelaWonders.Modules.Notifications.Infrastructure;

/// <summary>The module's own event: the test email an admin sends to check the mail settings.</summary>
internal sealed class OwnEvents : INotificationCatalog
{
    public IEnumerable<NotificationEventDefinition> Events =>
    [
        new(NotificationsEvents.TestEmail, "A test email to check the mail settings",
            new Dictionary<string, bool> { [NotificationChannels.Email] = true },
            ["name", "sentAt"],
            new Dictionary<string, NotificationTexts>
            {
                ["en"] = new("Test email from Lalibela Wonders", "Your mail settings work",
                    "Hello {{name}},\n\nThis test email was sent at {{sentAt}} (UTC). If you can read it, the platform can send email."),
            },
            Mandatory: true),
    ];
}

/// <summary>Email addresses shown in the delivery log: enough to recognise, not enough to harvest.</summary>
internal static class Masking
{
    public static string Address(string channel, string address)
    {
        if (channel != NotificationChannels.Email) return channel == NotificationChannels.Push ? "device" : address;
        var at = address.IndexOf('@');
        if (at <= 0) return "***";
        var local = address[..at];
        return $"{local[0]}{new string('*', Math.Min(6, Math.Max(1, local.Length - 1)))}{address[at..]}";
    }
}
