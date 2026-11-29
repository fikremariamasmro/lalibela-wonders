namespace LalibelaWonders.Shared.Hosting;

/// <summary>Background work a module needs done repeatedly: sending notifications, reminders,
/// clean-up. Registered by the module and run only by the worker, each job on its own loop.</summary>
public interface IRecurringJob
{
    string Name { get; }

    /// <summary>How long to wait after a run that did less than a full batch.</summary>
    TimeSpan Interval { get; }

    /// <summary>Does one batch and says how many items it handled; a full batch runs again at once.</summary>
    Task<int> RunAsync(CancellationToken ct);

    int BatchSize { get; }
}
