namespace LalibelaWonders.Shared.Notifications;

public static class NotificationChannels
{
    public const string Email = "email";
    public const string InApp = "in_app";
    public const string Push = "push";

    public static readonly IReadOnlyList<string> All = [Email, InApp, Push];
}

/// <summary>The words of one event in one language. <c>{{field}}</c> placeholders only.
/// <paramref name="Body"/> is plain text; blank lines separate paragraphs. In-app and push show
/// <paramref name="Title"/> and the first paragraph; email shows the subject, every paragraph and,
/// when the event has a link field, a button labelled <paramref name="ActionLabel"/>.</summary>
public sealed record NotificationTexts(string Subject, string Title, string Body, string? ActionLabel = null);

/// <summary>One kind of notification a module raises (docs/modules/notifications/domain-model.md).
/// <paramref name="Channels"/> maps each channel the event may use to whether it is on by default.
/// <paramref name="Mandatory"/> events (security, invitations, resets) ignore preferences.
/// <paramref name="Sensitive"/> events carry a credential link: their stored email body is cleared once sent.</summary>
public sealed record NotificationEventDefinition(
    string Code,
    string Description,
    IReadOnlyDictionary<string, bool> Channels,
    IReadOnlyList<string> Fields,
    IReadOnlyDictionary<string, NotificationTexts> Texts,
    bool Mandatory = false,
    bool Sensitive = false,
    string? LinkField = null);

/// <summary>Registered by each module that notifies, for its own events.</summary>
public interface INotificationCatalog
{
    IEnumerable<NotificationEventDefinition> Events { get; }
}
