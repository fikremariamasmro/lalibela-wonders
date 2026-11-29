using LalibelaWonders.Shared.Outbox;

namespace LalibelaWonders.Worker;

/// <summary>Runs the outbox dispatcher every few seconds; quicker again while there is a backlog.</summary>
public sealed class OutboxDispatchWorker(IServiceScopeFactory scopes, ILogger<OutboxDispatchWorker> logger) : BackgroundService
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
                done = await scope.ServiceProvider.GetRequiredService<OutboxDispatcher>().DispatchDueAsync(stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogError(ex, "Outbox dispatch failed; retrying");
            }
            if (done < OutboxDispatcher.BatchSize)
                await Task.Delay(Idle, stoppingToken).ContinueWith(_ => { }, CancellationToken.None);
        }
    }
}
