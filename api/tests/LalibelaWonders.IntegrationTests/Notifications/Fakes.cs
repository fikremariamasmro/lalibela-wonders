using System.Collections.Concurrent;
using LalibelaWonders.Shared.Notifications;

namespace LalibelaWonders.IntegrationTests;

public sealed class RecordingSender(string channel) : INotificationSender
{
    public string Channel => channel;
    public string Name => $"fake-{channel}";
    public ConcurrentQueue<ChannelMessage> Sent { get; } = new();

    /// <summary>What to answer for an address; default: delivered.</summary>
    public ConcurrentDictionary<string, ChannelResult> Answers { get; } = new(StringComparer.OrdinalIgnoreCase);

    public Task<ChannelResult> SendAsync(ChannelMessage message, CancellationToken ct)
    {
        if (Answers.TryGetValue(message.Address, out var answer)) return Task.FromResult(answer);
        Sent.Enqueue(message);
        return Task.FromResult(ChannelResult.Sent("250 ok"));
    }

    public IReadOnlyList<ChannelMessage> To(string address) => Sent.Where(m => string.Equals(m.Address, address, StringComparison.OrdinalIgnoreCase)).ToList();
}

/// <summary>An optional event (not mandatory, push on by default) to exercise preferences and push.</summary>
public sealed class TestEvents : INotificationCatalog
{
    public const string Optional = "test.optional";

    public IEnumerable<NotificationEventDefinition> Events =>
    [
        new(Optional, "An optional test notification",
            new Dictionary<string, bool> { [NotificationChannels.Email] = true, [NotificationChannels.InApp] = true, [NotificationChannels.Push] = true },
            ["name", "link"],
            new Dictionary<string, NotificationTexts> { ["en"] = new("Test for {{name}}", "Test title", "Something happened for {{name}}.", "Open") },
            LinkField: "link"),
    ];
}
