using LalibelaWonders.Modules.Notifications.Contracts;
using LalibelaWonders.Modules.Notifications.Infrastructure;
using LalibelaWonders.Modules.Notifications.Persistence;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Notifications.Queries;

/// <summary>The caller's own inbox, the bell's count, their notification settings and the push key.</summary>
internal sealed class InboxQueryHandlers(NotificationsDbContext db, EventCatalog catalog, NotificationOptions options)
{
    public async Task<IResult> ListAsync(Caller caller, string? cursor, int? limit, bool unreadOnly, CancellationToken ct)
    {
        var take = Math.Clamp(limit ?? 30, 1, 100);
        var query = db.InboxItems.AsNoTracking().Where(i => i.UserId == caller.UserId);
        if (unreadOnly) query = query.Where(i => i.ReadAtUtc == null);
        if (cursor is not null)
        {
            if (!Guid.TryParse(cursor, out var before)) return ApiResults.Validation("That page cursor isn't valid.");
            query = query.Where(i => i.Id.CompareTo(before) < 0);
        }
        var page = await query.OrderByDescending(i => i.Id).Take(take + 1)
            .Select(i => new InboxItemResponse(i.Id, i.Event, i.Title, i.Body, i.Link, i.CreatedAtUtc, i.ReadAtUtc)).ToListAsync(ct);
        var unread = await db.InboxItems.CountAsync(i => i.UserId == caller.UserId && i.ReadAtUtc == null, ct);
        return ApiResults.Ok(new InboxPageResponse(page.Take(take).ToList(), page.Count > take ? page[take - 1].Id.ToString() : null, unread));
    }

    public async Task<IResult> UnreadCountAsync(Caller caller, CancellationToken ct) =>
        ApiResults.Ok(new UnreadCountResponse(await db.InboxItems.CountAsync(i => i.UserId == caller.UserId && i.ReadAtUtc == null, ct)));

    public async Task<IResult> PreferencesAsync(Caller caller, CancellationToken ct)
    {
        var choices = await db.Preferences.AsNoTracking().Where(p => p.UserId == caller.UserId).ToListAsync(ct);
        var staffEvents = catalog.All.Where(e => e.Channels.ContainsKey(Shared.Notifications.NotificationChannels.InApp)).OrderBy(e => e.Code, StringComparer.Ordinal);
        var result = staffEvents.Select(e =>
        {
            var mine = choices.Where(p => p.Event == e.Code).ToDictionary(p => p.Channel, p => p.Enabled);
            return new EventPreferenceResponse(e.Code, e.Description, e.Channels
                .Select(c => new ChannelPreferenceResponse(c.Key, Channels.Enabled(e, c.Key, mine), c.Value, Channels.Locked(e, c.Key))).ToList());
        }).ToList();
        return ApiResults.Ok(result);
    }

    public IResult PushKey() => ApiResults.Ok(new PushKeyResponse(string.IsNullOrWhiteSpace(options.PushPublicKey) ? null : options.PushPublicKey));
}
