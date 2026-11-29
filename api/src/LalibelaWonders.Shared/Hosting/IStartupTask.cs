namespace LalibelaWonders.Shared.Hosting;

/// <summary>Work a module needs done once when the API starts, after migrations and before
/// requests are served: the first admin, system seed data. Must be safe to run on every start.</summary>
public interface IStartupTask
{
    Task RunAsync(CancellationToken ct);
}
