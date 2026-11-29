using System.Net;
using LalibelaWonders.Modules.Identity;
using LalibelaWonders.Modules.Notifications.Persistence;
using LalibelaWonders.Modules.Notifications.Persistence.Entities;
using LalibelaWonders.Shared.Notifications;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;
using static LalibelaWonders.IntegrationTests.IdentityClient;

namespace LalibelaWonders.IntegrationTests.Notifications;

/// <summary>docs/modules/notifications/workflows.md acceptance criteria, through the real outbox,
/// request handler and dispatcher, with recording senders in place of Zoho and the push services.</summary>
[Collection(ApiCollection.Name)]
public sealed class NotificationPipelineTests(ApiFixture api)
{
    private readonly IdentityClient identity = new(api);

    private async Task StageAsync(string eventCode, Guid? userId, string? email, Dictionary<string, string> fields)
    {
        await using var scope = api.Factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<NotificationsDbContext>();
        NotificationRequests.Stage(db, scope.ServiceProvider.GetRequiredService<IDataProtectionProvider>(), eventCode, new NotificationRecipient(userId, email, null), fields);
        await db.SaveChangesAsync();
    }

    private async Task<List<Delivery>> DeliveriesForAsync(string address)
    {
        await using var scope = api.Factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<NotificationsDbContext>().Deliveries.AsNoTracking().Where(d => d.Address == address).ToListAsync();
    }

    [Fact]
    public async Task An_invitation_is_emailed_with_its_link_and_the_stored_copy_loses_the_link()
    {
        var staff = await identity.CreateStaffAsync("Editor");
        await api.PumpNotificationsAsync();

        var email = Assert.Single(api.Email.To(staff.Email), m => m.Subject == "You're invited to the Lalibela Wonders admin");
        Assert.Contains("https://admin.test.example/en/invitation?token=", email.HtmlBody);
        Assert.Contains("https://admin.test.example/en/invitation?token=", email.TextBody);

        var stored = (await DeliveriesForAsync(staff.Email)).Single(d => d.Event == IdentityNotifications.Invitation);
        Assert.Equal(DeliveryStatus.Sent, stored.Status);
        Assert.DoesNotContain("token=", stored.TextBody);
        Assert.Null(stored.HtmlBody);
    }

    [Fact]
    public async Task A_security_event_reaches_the_inbox_and_can_be_marked_read()
    {
        var admin = await identity.AdminAsync();
        var staff = await identity.CreateStaffAsync("Editor");
        await identity.PostAsync($"/api/v1/identity/users/{staff.Id}/reset-two-factor", new { }, admin.AccessToken);
        await api.PumpNotificationsAsync();

        var (_, inbox) = await identity.SendAsync(HttpMethod.Get, "/api/v1/notifications/inbox", staff.AccessToken);
        var items = Data(inbox).GetProperty("items").EnumerateArray().ToList();
        Assert.Contains(items, i => i.GetProperty("event").GetString() == IdentityNotifications.TwoFactorChanged);
        var unread = Data(inbox).GetProperty("unread").GetInt32();
        Assert.True(unread >= 1);

        var id = items.First().GetProperty("id").GetString();
        Assert.Equal(HttpStatusCode.OK, (await identity.PostAsync($"/api/v1/notifications/inbox/{id}/read", new { }, staff.AccessToken)).Response.StatusCode);
        var (_, count) = await identity.SendAsync(HttpMethod.Get, "/api/v1/notifications/inbox/unread-count", staff.AccessToken);
        Assert.Equal(unread - 1, Data(count).GetProperty("unread").GetInt32());

        await identity.PostAsync("/api/v1/notifications/inbox/read-all", new { }, staff.AccessToken);
        var (_, after) = await identity.SendAsync(HttpMethod.Get, "/api/v1/notifications/inbox/unread-count", staff.AccessToken);
        Assert.Equal(0, Data(after).GetProperty("unread").GetInt32());
    }

    [Fact]
    public async Task Nobody_can_read_or_mark_another_users_inbox()
    {
        var admin = await identity.AdminAsync();
        var staff = await identity.CreateStaffAsync("Editor");
        await identity.PostAsync($"/api/v1/identity/users/{staff.Id}/reset-two-factor", new { }, admin.AccessToken);
        await api.PumpNotificationsAsync();
        var (_, theirs) = await identity.SendAsync(HttpMethod.Get, "/api/v1/notifications/inbox", staff.AccessToken);
        var itemId = Data(theirs).GetProperty("items").EnumerateArray().First().GetProperty("id").GetString();

        var other = await identity.CreateStaffAsync("Editor");
        var (mark, _) = await identity.PostAsync($"/api/v1/notifications/inbox/{itemId}/read", new { }, other.AccessToken);
        Assert.Equal(HttpStatusCode.NotFound, mark.StatusCode);
        var (_, mine) = await identity.SendAsync(HttpMethod.Get, "/api/v1/notifications/inbox", other.AccessToken);
        Assert.DoesNotContain(Data(mine).GetProperty("items").EnumerateArray(), i => i.GetProperty("id").GetString() == itemId);
    }

    [Fact]
    public async Task A_request_becomes_one_delivery_per_channel_however_often_it_is_handled()
    {
        var address = $"once-{Guid.NewGuid():N}@test.example";
        await StageAsync(TestEvents.Optional, null, address, new() { ["name"] = "Guest", ["link"] = "https://example.com/x" });

        await using (var scope = api.Factory.Services.CreateAsyncScope())
        {
            await using var appDb = api.NewDbContext();
            var message = await appDb.OutboxMessages.OrderByDescending(m => m.CreatedAtUtc).FirstAsync(m => m.Type == NotificationRequests.OutboxType);
            var handler = scope.ServiceProvider.GetServices<LalibelaWonders.Shared.Outbox.IOutboxHandler>().Single(h => h.Type == NotificationRequests.OutboxType);
            await handler.HandleAsync(message, CancellationToken.None);
            await handler.HandleAsync(message, CancellationToken.None);
        }
        await api.PumpNotificationsAsync();

        Assert.Single(await DeliveriesForAsync(address));
        Assert.Single(api.Email.To(address));
    }

    [Fact]
    public async Task A_request_for_an_unknown_event_stays_in_the_outbox()
    {
        await StageAsync("module.not_built_yet", null, $"later-{Guid.NewGuid():N}@test.example", new() { ["x"] = "y" });
        await api.PumpNotificationsAsync();

        await using var db = api.NewDbContext();
        var messages = await db.OutboxMessages.Where(m => m.Type == NotificationRequests.OutboxType && m.ProcessedAtUtc == null).ToListAsync();
        var pending = messages.Single(m => NotificationRequests.Read(m.Payload).Event == "module.not_built_yet");
        Assert.Null(pending.FailedAtUtc);
        Assert.Contains("Unknown notification event", pending.LastError);
    }

    [Fact]
    public async Task Preferences_turn_optional_channels_off_and_refuse_locked_ones()
    {
        var staff = await identity.CreateStaffAsync("Editor");
        var (_, list) = await identity.SendAsync(HttpMethod.Get, "/api/v1/notifications/preferences", staff.AccessToken);
        var reset = Data(list).EnumerateArray().Single(e => e.GetProperty("event").GetString() == IdentityNotifications.TwoFactorChanged);
        Assert.All(reset.GetProperty("channels").EnumerateArray(), c => Assert.True(c.GetProperty("locked").GetBoolean()));

        var (locked, _) = await identity.SendAsync(HttpMethod.Put, "/api/v1/notifications/preferences", staff.AccessToken,
            new { changes = new[] { new { @event = IdentityNotifications.TwoFactorChanged, channel = "email", enabled = false } } });
        Assert.Equal(HttpStatusCode.BadRequest, locked.StatusCode);

        var (saved, _) = await identity.SendAsync(HttpMethod.Put, "/api/v1/notifications/preferences", staff.AccessToken,
            new { changes = new[] { new { @event = TestEvents.Optional, channel = "email", enabled = false } } });
        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);

        await StageAsync(TestEvents.Optional, staff.Id, null, new() { ["name"] = "Staff", ["link"] = "https://admin.test.example/en" });
        await api.PumpNotificationsAsync();
        Assert.DoesNotContain(await DeliveriesForAsync(staff.Email), d => d.Event == TestEvents.Optional);
        var (_, inbox) = await identity.SendAsync(HttpMethod.Get, "/api/v1/notifications/inbox", staff.AccessToken);
        Assert.Contains(Data(inbox).GetProperty("items").EnumerateArray(), i => i.GetProperty("event").GetString() == TestEvents.Optional);
    }

    [Fact]
    public async Task Push_goes_to_each_subscribed_device_and_an_expired_subscription_is_removed()
    {
        var staff = await identity.CreateStaffAsync("Editor");
        var endpoint = $"https://fcm.googleapis.com/fcm/send/{Guid.NewGuid():N}";
        var (registered, _) = await identity.PostAsync("/api/v1/identity/me/push-subscriptions",
            new { endpoint, p256dh = "BPubKeyTest", auth = "authTest" }, staff.AccessToken);
        Assert.Equal(HttpStatusCode.OK, registered.StatusCode);
        var (refused, _) = await identity.PostAsync("/api/v1/identity/me/push-subscriptions",
            new { endpoint = "https://169.254.169.254/push", p256dh = "x", auth = "y" }, staff.AccessToken);
        Assert.Equal(HttpStatusCode.BadRequest, refused.StatusCode);

        await StageAsync(TestEvents.Optional, staff.Id, null, new() { ["name"] = "Staff", ["link"] = "https://admin.test.example/en/team" });
        await api.PumpNotificationsAsync();
        var push = Assert.Single(api.Push.To(endpoint));
        Assert.Equal("Test title", push.Subject);
        Assert.Equal("https://admin.test.example/en/team", push.Link);

        api.Push.Answers[endpoint] = ChannelResult.Expired("410: the subscription has expired");
        await StageAsync(TestEvents.Optional, staff.Id, null, new() { ["name"] = "Staff", ["link"] = "https://admin.test.example/en" });
        await api.PumpNotificationsAsync();
        await StageAsync(TestEvents.Optional, staff.Id, null, new() { ["name"] = "Staff", ["link"] = "https://admin.test.example/en" });
        await api.PumpNotificationsAsync();

        await using var scope = api.Factory.Services.CreateAsyncScope();
        var deliveries = await scope.ServiceProvider.GetRequiredService<NotificationsDbContext>().Deliveries.AsNoTracking()
            .Where(d => d.UserId == staff.Id && d.Channel == NotificationChannels.Push).OrderBy(d => d.CreatedAtUtc).ToListAsync();
        Assert.Equal([DeliveryStatus.Sent, DeliveryStatus.Skipped], deliveries.Select(d => d.Status));
    }

    [Fact]
    public async Task A_rejected_email_fails_and_an_admin_can_retry_it()
    {
        var admin = await identity.AdminAsync();
        var address = $"bounce-{Guid.NewGuid():N}@test.example";
        api.Email.Answers[address] = ChannelResult.Rejected("550 mailbox unavailable");
        await StageAsync(TestEvents.Optional, null, address, new() { ["name"] = "Guest", ["link"] = "https://example.com" });
        await api.PumpNotificationsAsync();
        var failed = Assert.Single(await DeliveriesForAsync(address));
        Assert.Equal(DeliveryStatus.Failed, failed.Status);
        Assert.Equal("550 mailbox unavailable", failed.LastResult);

        api.Email.Answers.TryRemove(address, out _);
        var (retried, _) = await identity.PostAsync($"/api/v1/notifications/deliveries/{failed.Id}/retry", new { }, admin.AccessToken);
        Assert.Equal(HttpStatusCode.OK, retried.StatusCode);
        await api.PumpNotificationsAsync();
        Assert.Equal(DeliveryStatus.Sent, Assert.Single(await DeliveriesForAsync(address)).Status);
    }

    [Fact]
    public async Task A_retryable_failure_backs_off_without_giving_up()
    {
        var address = $"busy-{Guid.NewGuid():N}@test.example";
        api.Email.Answers[address] = ChannelResult.TryAgain("421 try later");
        await StageAsync(TestEvents.Optional, null, address, new() { ["name"] = "Guest", ["link"] = "https://example.com" });
        await api.PumpNotificationsAsync();

        var delivery = Assert.Single(await DeliveriesForAsync(address));
        Assert.Equal(DeliveryStatus.Pending, delivery.Status);
        Assert.Equal(1, delivery.Attempts);
        Assert.True(delivery.NextAttemptAtUtc > DateTimeOffset.UtcNow.AddSeconds(20));
        api.Email.Answers.TryRemove(address, out _);
    }

    [Fact]
    public async Task The_email_gate_holds_back_sending_once_the_limit_is_reached()
    {
        await using var scope = api.Factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<NotificationsDbContext>();
        var minuteAgo = DateTimeOffset.UtcNow.AddMinutes(-1);
        var sent = await db.Deliveries.CountAsync(d => d.Channel == NotificationChannels.Email && d.SentAtUtc >= minuteAgo);

        var open = new LalibelaWonders.Modules.Notifications.Infrastructure.EmailGate(
            new LalibelaWonders.Modules.Notifications.Infrastructure.NotificationOptions { EmailMaxPerMinute = sent + 1, EmailMaxPerDay = 0 }, TimeProvider.System);
        Assert.Null(await open.HoldUntilAsync(db, CancellationToken.None));
        var full = new LalibelaWonders.Modules.Notifications.Infrastructure.EmailGate(
            new LalibelaWonders.Modules.Notifications.Infrastructure.NotificationOptions { EmailMaxPerMinute = Math.Max(1, sent), EmailMaxPerDay = 0 }, TimeProvider.System);
        if (sent > 0) Assert.NotNull(await full.HoldUntilAsync(db, CancellationToken.None));

        open.Pause(DateTimeOffset.UtcNow.AddMinutes(5));
        Assert.NotNull(await open.HoldUntilAsync(db, CancellationToken.None));
    }

    [Fact]
    public async Task The_delivery_log_and_test_email_need_their_permissions()
    {
        var editor = await identity.CreateStaffAsync("Editor");
        Assert.Equal(HttpStatusCode.Forbidden, (await identity.SendAsync(HttpMethod.Get, "/api/v1/notifications/deliveries", editor.AccessToken)).Response.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await identity.PostAsync("/api/v1/notifications/test-email", new { }, editor.AccessToken)).Response.StatusCode);

        var admin = await identity.AdminAsync();
        var (accepted, _) = await identity.PostAsync("/api/v1/notifications/test-email", new { }, admin.AccessToken);
        Assert.Equal(HttpStatusCode.Accepted, accepted.StatusCode);
        await api.PumpNotificationsAsync();
        Assert.Contains(api.Email.To(BootstrapEmail), m => m.Subject == "Test email from Lalibela Wonders");

        var (_, log) = await identity.SendAsync(HttpMethod.Get, "/api/v1/notifications/deliveries?channel=email&limit=100", admin.AccessToken);
        var rows = Data(log).GetProperty("items").EnumerateArray().ToList();
        Assert.NotEmpty(rows);
        Assert.All(rows, r => Assert.Contains("*", r.GetProperty("recipient").GetString()));
    }
}
