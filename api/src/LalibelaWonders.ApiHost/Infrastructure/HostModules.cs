using LalibelaWonders.Modules.Identity;
using LalibelaWonders.Shared;
using LalibelaWonders.Shared.Persistence;

namespace LalibelaWonders.ApiHost.Infrastructure;

/// <summary>The business modules this host runs, in registration order. A module joins here only
/// after its docs are complete (docs/standards/module-development-standard.md).</summary>
public static class HostModules
{
    public static IModule[] Create() => [new IdentityModule()];

    /// <summary>Puts every module's tables in the migration model (migrations, design time, tests).</summary>
    public static void RegisterSchemas()
    {
        foreach (var module in Create()) AppDbContext.RegisterModuleAssembly(module.GetType().Assembly);
    }
}
