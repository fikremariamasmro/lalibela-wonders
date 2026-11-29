using LalibelaWonders.Shared.Hosting;

namespace LalibelaWonders.Worker;

/// <summary>Runs every module's <see cref="IRecurringJob"/> on its own loop: a full batch runs again
/// at once, anything less waits the job's interval. A failing run is logged and retried.</summary>
public sealed class RecurringJobsWorker(IServiceScopeFactory scopes, ILogger<RecurringJobsWorker> logger) : BackgroundService
{
    protected override Task ExecuteAsync(CancellationToken stoppingToken)
    {
        List<(Type Type, string Name, TimeSpan Interval, int Batch)> jobs;
        using (var scope = scopes.CreateScope())
            jobs = scope.ServiceProvider.GetServices<IRecurringJob>().Select(j => (j.GetType(), j.Name, j.Interval, j.BatchSize)).ToList();
        logger.LogInformation("Running recurring jobs: {Jobs}", string.Join(", ", jobs.Select(j => j.Name)));
        return Task.WhenAll(jobs.Select(job => LoopAsync(job.Type, job.Name, job.Interval, job.Batch, stoppingToken)));
    }

    private async Task LoopAsync(Type type, string name, TimeSpan interval, int batch, CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            var done = 0;
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                var job = scope.ServiceProvider.GetServices<IRecurringJob>().First(j => j.GetType() == type);
                done = await job.RunAsync(ct);
            }
            catch (Exception ex) when (!ct.IsCancellationRequested)
            {
                logger.LogError(ex, "Recurring job {Job} failed; retrying", name);
            }
            if (done < batch) await Task.Delay(interval, ct).ContinueWith(_ => { }, CancellationToken.None);
        }
    }
}
