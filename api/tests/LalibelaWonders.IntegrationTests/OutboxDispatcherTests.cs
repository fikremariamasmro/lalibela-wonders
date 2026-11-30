using LalibelaWonders.Shared.Outbox;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace LalibelaWonders.IntegrationTests;

/// <summary>ADR 0008: staged side effects run once through their handler, retry on failure, and
/// are never dropped for want of a handler.</summary>
[Collection(ApiCollection.Name)]
public sealed class OutboxDispatcherTests(ApiFixture api)
{
    private sealed class RecordingHandler(string type, bool fail = false) : IOutboxHandler
    {
        public List<Guid> Handled { get; } = [];
        public string Type => type;

        public Task HandleAsync(OutboxMessage message, CancellationToken ct)
        {
            if (fail) throw new InvalidOperationException("provider unavailable");
            Handled.Add(message.Id);
            return Task.CompletedTask;
        }
    }

    private async Task<OutboxMessage> StageAsync(string type)
    {
        await using var db = api.NewDbContext();
        var message = OutboxMessage.Create(type, """{"n":1}""");
        db.OutboxMessages.Add(message);
        await db.SaveChangesAsync();
        return message;
    }

    private async Task<OutboxMessage> ReloadAsync(Guid id)
    {
        await using var db = api.NewDbContext();
        return await db.OutboxMessages.SingleAsync(m => m.Id == id);
    }

    private async Task DispatchAsync(params IOutboxHandler[] handlers)
    {
        await using var db = api.NewDbContext();
        await new OutboxDispatcher(db, handlers, NullLogger<OutboxDispatcher>.Instance, TimeProvider.System).DispatchDueAsync(CancellationToken.None);
    }

    [Fact]
    public async Task A_due_message_runs_once_and_is_marked_processed()
    {
        var type = $"test.ok.{Guid.NewGuid():N}";
        var message = await StageAsync(type);
        var handler = new RecordingHandler(type);

        await DispatchAsync(handler);
        await DispatchAsync(handler);

        Assert.Equal([message.Id], handler.Handled);
        var stored = await ReloadAsync(message.Id);
        Assert.NotNull(stored.ProcessedAtUtc);
        Assert.Equal(1, stored.Attempts);
    }

    [Fact]
    public async Task A_failure_is_recorded_and_retried_later()
    {
        var type = $"test.fail.{Guid.NewGuid():N}";
        var message = await StageAsync(type);

        await DispatchAsync(new RecordingHandler(type, fail: true));

        var stored = await ReloadAsync(message.Id);
        Assert.Null(stored.ProcessedAtUtc);
        Assert.Null(stored.FailedAtUtc);
        Assert.Equal("provider unavailable", stored.LastError);
        Assert.True(stored.NextAttemptAtUtc > DateTimeOffset.UtcNow);
    }

    [Fact]
    public async Task A_message_without_a_handler_is_kept_for_later()
    {
        var message = await StageAsync($"test.unknown.{Guid.NewGuid():N}");

        await DispatchAsync();

        var stored = await ReloadAsync(message.Id);
        Assert.Null(stored.ProcessedAtUtc);
        Assert.Null(stored.FailedAtUtc);
        Assert.Contains("No handler", stored.LastError);
        Assert.Equal(0, stored.Attempts);
        Assert.True(stored.NextAttemptAtUtc > DateTimeOffset.UtcNow.AddMinutes(4));
    }

    [Fact]
    public async Task Waiting_for_a_handler_never_uses_up_the_attempts()
    {
        var type = $"test.later.{Guid.NewGuid():N}";
        var message = await StageAsync(type);
        for (var i = 0; i < OutboxDispatcher.MaxAttempts + 2; i++)
        {
            await DispatchAsync();
            await using var db = api.NewDbContext();
            await db.OutboxMessages.Where(m => m.Id == message.Id)
                .ExecuteUpdateAsync(s => s.SetProperty(m => m.NextAttemptAtUtc, DateTimeOffset.UtcNow.AddSeconds(-1)));
        }
        var stored = await ReloadAsync(message.Id);
        Assert.Null(stored.FailedAtUtc);
        Assert.Equal(0, stored.Attempts);

        var handler = new RecordingHandler(type);
        await DispatchAsync(handler);
        Assert.Equal([message.Id], handler.Handled);
    }

    private sealed class SlowHandler(string type) : IOutboxHandler
    {
        public List<Guid> Handled { get; } = [];
        public string Type => type;
        public OutboxLane Lane => OutboxLane.Slow;

        public Task HandleAsync(OutboxMessage message, CancellationToken ct)
        {
            Handled.Add(message.Id);
            return Task.CompletedTask;
        }
    }

    [Fact]
    public async Task A_backlog_of_slow_work_never_holds_up_the_fast_lane()
    {
        var slowType = $"test.slow.{Guid.NewGuid():N}";
        var fastType = $"test.fast.{Guid.NewGuid():N}";
        var slow = new SlowHandler(slowType);
        var fast = new RecordingHandler(fastType);
        var backlog = new List<OutboxMessage>();
        for (var i = 0; i < 3; i++) backlog.Add(await StageAsync(slowType)); // staged first, so due first
        var email = await StageAsync(fastType);

        await using (var db = api.NewDbContext())
            await new OutboxDispatcher(db, [slow, fast], NullLogger<OutboxDispatcher>.Instance, TimeProvider.System).DispatchDueAsync(OutboxLane.Fast, CancellationToken.None);
        Assert.Equal([email.Id], fast.Handled);
        Assert.Empty(slow.Handled);

        await using (var db = api.NewDbContext())
            await new OutboxDispatcher(db, [slow, fast], NullLogger<OutboxDispatcher>.Instance, TimeProvider.System).DispatchDueAsync(OutboxLane.Slow, CancellationToken.None);
        Assert.Equal(backlog.Select(m => m.Id), slow.Handled);
        Assert.Equal([email.Id], fast.Handled);
    }
}
