using System.Text.RegularExpressions;
using LalibelaWonders.Shared.Notifications;

namespace LalibelaWonders.Modules.Notifications.Infrastructure;

/// <summary>Every module's events, validated once when the host starts: a text that names a field
/// its event doesn't declare, a missing English text or an unknown channel stops the host rather
/// than failing on a customer's email later.</summary>
internal sealed partial class EventCatalog
{
    private readonly Dictionary<string, NotificationEventDefinition> events;

    public EventCatalog(IEnumerable<INotificationCatalog> catalogs)
    {
        events = new Dictionary<string, NotificationEventDefinition>(StringComparer.Ordinal);
        var problems = new List<string>();
        foreach (var definition in catalogs.SelectMany(c => c.Events))
        {
            if (!events.TryAdd(definition.Code, definition)) problems.Add($"{definition.Code} is declared twice.");
            problems.AddRange(Validate(definition));
        }
        if (problems.Count > 0) throw new InvalidOperationException($"The notification catalogue is invalid: {string.Join(" ", problems)}");
    }

    public IReadOnlyCollection<NotificationEventDefinition> All => events.Values;

    public NotificationEventDefinition? Find(string code) => events.GetValueOrDefault(code);

    public static IEnumerable<string> Validate(NotificationEventDefinition definition)
    {
        if (definition.Channels.Count == 0) yield return $"{definition.Code} has no channels.";
        foreach (var channel in definition.Channels.Keys.Where(c => !NotificationChannels.All.Contains(c)))
            yield return $"{definition.Code} names an unknown channel {channel}.";
        if (!definition.Texts.ContainsKey("en")) yield return $"{definition.Code} has no English texts.";
        if (definition.LinkField is not null && !definition.Fields.Contains(definition.LinkField))
            yield return $"{definition.Code}'s link field {definition.LinkField} isn't one of its fields.";
        foreach (var (locale, texts) in definition.Texts)
            foreach (var used in new[] { texts.Subject, texts.Title, texts.Body, texts.ActionLabel ?? "" }.SelectMany(Placeholders).Distinct())
                if (!definition.Fields.Contains(used))
                    yield return $"{definition.Code} ({locale}) uses {{{{{used}}}}}, which isn't one of its fields.";
    }

    public static IEnumerable<string> Placeholders(string text) => Placeholder().Matches(text).Select(m => m.Groups[1].Value);

    [GeneratedRegex(@"\{\{\s*([A-Za-z][A-Za-z0-9_]*)\s*\}\}")]
    internal static partial Regex Placeholder();
}
