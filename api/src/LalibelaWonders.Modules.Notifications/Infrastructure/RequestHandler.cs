using LalibelaWonders.Modules.Notifications.Persistence;
using LalibelaWonders.Modules.Notifications.Persistence.Entities;
using LalibelaWonders.Shared.Notifications;
using LalibelaWonders.Shared.Outbox;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Notifications.Infrastructure;

/// <summary>Turns a staged <c>notifications.requested</c> message into an inbox item and pending
/// deliveries (docs/modules/notifications/workflows.md#a-module-notifies). Safe to run twice: what
/// already exists for the request isn't written again.</summary>
internal sealed class RequestHandler(NotificationsDbContext db, EventCatalog catalog, MessageRenderer renderer, IStaffDirectory staff,
    IDataProtectionProvider protection, TimeProvider clock) : IOutboxHandler
{
    public string Type => NotificationRequests.OutboxType;

    public async Task HandleAsync(OutboxMessage message, CancellationToken ct)
    {
        var request = NotificationRequests.Read(message.Payload);
        var definition = catalog.Find(request.Event)
            ?? throw new InvalidOperationException($"Unknown notification event {request.Event}: kept for when a module declares it.");
        var fields = NotificationRequests.Fields(protection, request);

        var contact = request.Recipient.UserId is { } userId ? await staff.FindAsync(userId, ct) : null;
        var email = contact?.Email ?? request.Recipient.Email;
        var locale = definition.Texts.ContainsKey(request.Locale) ? request.Locale : "en";
        var rendered = renderer.Render(definition, definition.Texts[locale], fields);

        var choices = contact is null ? [] : await db.Preferences.AsNoTracking()
            .Where(p => p.UserId == contact.UserId && p.Event == definition.Code).ToDictionaryAsync(p => p.Channel, p => p.Enabled, ct);
        bool Wants(string channel) => Channels.Enabled(definition, channel, choices);

        var now = clock.GetUtcNow();
        var existing = await db.Deliveries.Where(d => d.RequestId == message.Id).Select(d => d.Channel + "|" + d.Address).ToListAsync(ct);

        if (contact is { Active: true } && Wants(NotificationChannels.InApp)
            && !await db.InboxItems.AnyAsync(i => i.UserId == contact.UserId && i.RequestId == message.Id, ct))
        {
            db.InboxItems.Add(new InboxItem
            {
                Id = Guid.CreateVersion7(),
                UserId = contact.UserId,
                RequestId = message.Id,
                Event = definition.Code,
                Title = Trim(rendered.Title, 200),
                Body = Trim(rendered.Summary, 1000),
                Link = rendered.Link,
                CreatedAtUtc = now,
            });
        }

        void Add(string channel, string address, string? subject, string text, string? html)
        {
            if (existing.Contains($"{channel}|{address}")) return;
            db.Deliveries.Add(new Delivery
            {
                Id = Guid.CreateVersion7(),
                RequestId = message.Id,
                Event = definition.Code,
                Channel = channel,
                UserId = contact?.UserId ?? request.Recipient.UserId,
                Address = address,
                Locale = locale,
                Subject = subject is null ? null : Trim(subject, 300),
                TextBody = text,
                HtmlBody = html,
                Link = rendered.Link,
                Sensitive = definition.Sensitive,
                CorrelationId = message.CorrelationId,
                CreatedAtUtc = now,
                NextAttemptAtUtc = now,
            });
        }

        if (!string.IsNullOrWhiteSpace(email) && Wants(NotificationChannels.Email))
            Add(NotificationChannels.Email, email.Trim(), rendered.Subject, rendered.Text, rendered.Html);

        if (contact is { Active: true } && Wants(NotificationChannels.Push))
            foreach (var subscription in contact.PushSubscriptions)
                Add(NotificationChannels.Push, subscription.SubscriptionId.ToString(), rendered.Title, rendered.Summary, null);

        await db.SaveChangesAsync(ct);
    }

    private static string Trim(string value, int max) => value.Length <= max ? value : value[..(max - 1)] + "…";
}

/// <summary>Which channels an event reaches a staff member on: allowed by the event, then the
/// user's choice, else the event's default. In-app is always on; mandatory events always email.</summary>
internal static class Channels
{
    public static bool Locked(NotificationEventDefinition definition, string channel) =>
        channel == NotificationChannels.InApp || (definition.Mandatory && channel == NotificationChannels.Email);

    public static bool Enabled(NotificationEventDefinition definition, string channel, IReadOnlyDictionary<string, bool> choices)
    {
        if (!definition.Channels.TryGetValue(channel, out var byDefault)) return false;
        if (Locked(definition, channel)) return true;
        return choices.TryGetValue(channel, out var chosen) ? chosen : byDefault;
    }
}
