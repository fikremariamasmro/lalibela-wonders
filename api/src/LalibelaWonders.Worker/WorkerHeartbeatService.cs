namespace LalibelaWonders.Worker;

/// <summary>Logs a heartbeat every few minutes so a silent worker is visible in the logs.</summary>
public sealed class WorkerHeartbeatService(ILogger<WorkerHeartbeatService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(5));
        logger.LogInformation("Worker started");
        while (await timer.WaitForNextTickAsync(stoppingToken).ConfigureAwait(false) is true)
            logger.LogInformation("Worker heartbeat");
    }
}
