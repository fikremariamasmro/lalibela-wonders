using LalibelaWonders.Shared.Outbox;

namespace LalibelaWonders.Worker;

/// <summary>Runs the outbox dispatcher for one lane every few seconds; at once again while there is a
/// backlog. The worker runs one per lane, so slow image work never holds up emails.</summary>
public sealed class OutboxDispatchWorker(IServiceScopeFactory scopes, ILogger<OutboxDispatchWorker> logger, OutboxLane lane) : BackgroundService
{
    private static readonly TimeSpan Idle = TimeSpan.FromSeconds(3);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            var done = 0;
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                done = await scope.ServiceProvider.GetRequiredService<OutboxDispatcher>().DispatchDueAsync(lane, stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogError(ex, "Outbox dispatch ({Lane} lane) failed; retrying", lane);
            }
            if (done < (lane == OutboxLane.Slow ? OutboxDispatcher.SlowBatchSize : OutboxDispatcher.BatchSize))
                await Task.Delay(Idle, stoppingToken).ContinueWith(_ => { }, CancellationToken.None);
        }
    }
}
