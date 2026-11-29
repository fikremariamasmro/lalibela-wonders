using System.Text.Json;
using LalibelaWonders.Modules.Notifications.Contracts;
using LalibelaWonders.Modules.Notifications.Infrastructure;
using LalibelaWonders.Modules.Notifications.Persistence;
using LalibelaWonders.Modules.Notifications.Persistence.Entities;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Notifications.Commands;

/// <summary>A staff member's own channel choices; locked channels (in-app, a mandatory event's email) can't be changed.</summary>
internal sealed class PreferenceCommandHandlers(NotificationsDbContext db, EventCatalog catalog, TimeProvider clock)
{
    public async Task<IResult> SetAsync(Caller caller, SetPreferencesRequest request, CancellationToken ct)
    {
        var changes = request.Changes ?? [];
        if (changes.Count is 0 or > 100) return ApiResults.Validation("Send between 1 and 100 changes.");
        foreach (var change in changes)
        {
            var definition = change.Event is null ? null : catalog.Find(change.Event);
            if (definition is null || change.Channel is null || !definition.Channels.ContainsKey(change.Channel))
                return ApiResults.Validation($"Unknown event or channel: {change.Event}/{change.Channel}.");
            if (Channels.Locked(definition, change.Channel))
                return ApiResults.Validation($"{change.Event} on {change.Channel} can't be turned off.");
        }

        var now = clock.GetUtcNow();
        var keys = changes.Select(c => c.Event!).Distinct().ToList();
        var existing = await db.Preferences.Where(p => p.UserId == caller.UserId && keys.Contains(p.Event)).ToListAsync(ct);
        foreach (var change in changes)
        {
            var row = existing.FirstOrDefault(p => p.Event == change.Event && p.Channel == change.Channel);
            if (row is null)
            {
                row = new Preference { UserId = caller.UserId, Event = change.Event!, Channel = change.Channel! };
                db.Preferences.Add(row);
                existing.Add(row);
            }
            row.Enabled = change.Enabled;
            row.UpdatedAtUtc = now;
        }
        db.Audit(caller.UserId, NotificationsAuditActions.PreferencesChanged, "user", caller.UserId.ToString(),
            JsonSerializer.Serialize(changes.Select(c => new { c.Event, c.Channel, c.Enabled })));
        await db.SaveChangesAsync(ct);
        return Results.Json(ApiEnvelope.Ok("Notification settings saved."));
    }
}
