using LalibelaWonders.Modules.Shop.Persistence.Entities;
using LalibelaWonders.Shared.Persistence;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Shop.Persistence;

public sealed class ShopDbContext(DbContextOptions<ShopDbContext> options) : ModuleDbContext(options)
{
    public const string Schema = "shop";

    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Artisan> Artisans => Set<Artisan>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<Variant> Variants => Set<Variant>();
    public DbSet<StockMovement> StockMovements => Set<StockMovement>();
    public DbSet<ShopSlug> Slugs => Set<ShopSlug>();
    public DbSet<ShippingZone> Zones => Set<ShippingZone>();
    public DbSet<ShippingRate> Rates => Set<ShippingRate>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderLine> OrderLines => Set<OrderLine>();
    public DbSet<OrderStatusChange> StatusChanges => Set<OrderStatusChange>();
    public DbSet<ShopReferenceCounter> ReferenceCounters => Set<ShopReferenceCounter>();
}
