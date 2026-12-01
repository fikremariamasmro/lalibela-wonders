using LalibelaWonders.Shared.Notifications;

namespace LalibelaWonders.Modules.Payments.Infrastructure;

/// <summary>Payments' notification to staff (docs/modules/payments/workflows.md#notifications-raised). Receipts to
/// customers come from the owner's module, which knows the customer.</summary>
internal sealed class PaymentsEvents : INotificationCatalog
{
    public IEnumerable<NotificationEventDefinition> Events =>
    [
        new(PaymentsNotifications.ConfirmationNeeded, "A large payment or refund waits for a second person",
            new Dictionary<string, bool> { [NotificationChannels.InApp] = true, [NotificationChannels.Email] = true, [NotificationChannels.Push] = false },
            ["reference", "kind", "amount", "recordedBy", "link"],
            new Dictionary<string, NotificationTexts> { ["en"] = new("{{kind}} of {{amount}} to confirm ({{reference}})", "{{kind}} to confirm: {{amount}}",
                "{{recordedBy}} recorded a {{kind}} of {{amount}} on {{reference}}. It counts once someone else confirms it.\n\nCheck it against the bank before confirming.", "Open the booking") },
            LinkField: "link"),
    ];
}
