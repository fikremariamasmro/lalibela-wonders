using LalibelaWonders.Modules.Audit;
using LalibelaWonders.Modules.Catalog;
using LalibelaWonders.Modules.Bookings;
using LalibelaWonders.Modules.Content;
using LalibelaWonders.Modules.Payments;
using LalibelaWonders.Modules.Shop;
using LalibelaWonders.Modules.Identity;
using LalibelaWonders.Modules.Media;
using LalibelaWonders.Modules.Notifications;
using LalibelaWonders.Shared;
using LalibelaWonders.Shared.Persistence;

namespace LalibelaWonders.ApiHost.Infrastructure;

/// <summary>The business modules this host runs, in registration order. A module joins here only
/// after its docs are complete (docs/standards/module-development-standard.md).</summary>
public static class HostModules
{
    public static IModule[] Create() => [new IdentityModule(), new NotificationsModule(), new AuditModule(), new MediaModule(), new CatalogModule(), new ContentModule(), new PaymentsModule(), new BookingsModule(), new ShopModule()];

    /// <summary>Puts every module's tables in the migration model (migrations, design time, tests).</summary>
    public static void RegisterSchemas()
    {
        foreach (var module in Create()) AppDbContext.RegisterModuleAssembly(module.GetType().Assembly);
    }
}
