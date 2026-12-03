using System.Text.Json;
using LalibelaWonders.Modules.Shop.Persistence.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LalibelaWonders.Modules.Shop.Persistence.Configurations;

/// <summary>jsonb columns compared by their JSON, so an edit inside a value is noticed.</summary>
internal static class JsonColumn
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    public static string Write<T>(T value) => JsonSerializer.Serialize(value, Json);
    public static T Read<T>(string json) where T : new() => JsonSerializer.Deserialize<T>(json, Json) ?? new T();

    public static void Jsonb<TEntity, TValue>(this EntityTypeBuilder<TEntity> builder, System.Linq.Expressions.Expression<Func<TEntity, TValue>> property)
        where TEntity : class where TValue : class, new() =>
        builder.Property(property)
            .HasConversion(v => Write(v), s => Read<TValue>(s),
                new ValueComparer<TValue>((a, b) => Write(a) == Write(b), v => Write(v).GetHashCode(StringComparison.Ordinal), v => Read<TValue>(Write(v))))
            .HasColumnType("jsonb")
            .IsRequired();
}

internal sealed class CategoryConfiguration : IEntityTypeConfiguration<Category>
{
    public void Configure(EntityTypeBuilder<Category> b)
    {
        b.ToTable("categories", ShopDbContext.Schema);
        b.HasKey(x => x.Id);
        b.Property(x => x.Code).HasMaxLength(40).IsRequired();
        b.HasIndex(x => x.Code).IsUnique();
        b.Property(x => x.Version).IsRowVersion();
        b.Jsonb(x => x.Translations);
    }
}

internal sealed class ArtisanConfiguration : IEntityTypeConfiguration<Artisan>
{
    public void Configure(EntityTypeBuilder<Artisan> b)
    {
        b.ToTable("artisans", ShopDbContext.Schema);
        b.HasKey(x => x.Id);
        b.Property(x => x.Name).HasMaxLength(120).IsRequired();
        b.Property(x => x.Version).IsRowVersion();
        b.Jsonb(x => x.Translations);
    }
}

internal sealed class ProductConfiguration : IEntityTypeConfiguration<Product>
{
    public void Configure(EntityTypeBuilder<Product> b)
    {
        b.ToTable("products", ShopDbContext.Schema);
        b.HasKey(x => x.Id);
        b.Property(x => x.Code).HasMaxLength(20).IsRequired();
        b.HasIndex(x => x.Code).IsUnique();
        b.Property(x => x.HsCode).HasMaxLength(12);
        b.Property(x => x.Status).HasMaxLength(20).IsRequired();
        b.Property(x => x.Version).IsRowVersion();
        b.Jsonb(x => x.Translations);
        b.HasOne<Category>().WithMany().HasForeignKey(x => x.CategoryId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Artisan>().WithMany().HasForeignKey(x => x.ArtisanId).OnDelete(DeleteBehavior.SetNull);
        b.HasMany(x => x.Variants).WithOne().HasForeignKey(v => v.ProductId).OnDelete(DeleteBehavior.Cascade);
        b.HasIndex(x => new { x.Status, x.SortOrder });
    }
}

internal sealed class VariantConfiguration : IEntityTypeConfiguration<Variant>
{
    public void Configure(EntityTypeBuilder<Variant> b)
    {
        b.ToTable("variants", ShopDbContext.Schema, t =>
        {
            t.HasCheckConstraint("ck_variants_stock", "reserved >= 0 AND on_hand >= 0 AND reserved <= on_hand");
            t.HasCheckConstraint("ck_variants_price", "price_cents > 0 AND weight_grams > 0");
        });
        b.HasKey(x => x.Id);
        b.Property(x => x.Sku).HasMaxLength(40).IsRequired();
        b.HasIndex(x => x.Sku).IsUnique();
        b.Jsonb(x => x.Options);
    }
}

internal sealed class StockMovementConfiguration : IEntityTypeConfiguration<StockMovement>
{
    public void Configure(EntityTypeBuilder<StockMovement> b)
    {
        b.ToTable("stock_movements", ShopDbContext.Schema);
        b.HasKey(x => x.Id);
        b.Property(x => x.Reason).HasMaxLength(20).IsRequired();
        b.Property(x => x.Note).HasMaxLength(200);
        b.HasIndex(x => new { x.VariantId, x.AtUtc });
    }
}

internal sealed class ShopSlugConfiguration : IEntityTypeConfiguration<ShopSlug>
{
    public void Configure(EntityTypeBuilder<ShopSlug> b)
    {
        b.ToTable("slugs", ShopDbContext.Schema);
        b.HasKey(x => x.Id);
        b.Property(x => x.EntityType).HasMaxLength(20).IsRequired();
        b.Property(x => x.Locale).HasMaxLength(5).IsRequired();
        b.Property(x => x.Value).HasMaxLength(80).IsRequired();
        b.HasIndex(x => new { x.EntityType, x.Locale, x.Value }).IsUnique();
        b.HasIndex(x => new { x.EntityType, x.EntityId, x.Locale }).IsUnique().HasFilter("is_current");
    }
}

internal sealed class ShippingZoneConfiguration : IEntityTypeConfiguration<ShippingZone>
{
    public void Configure(EntityTypeBuilder<ShippingZone> b)
    {
        b.ToTable("shipping_zones", ShopDbContext.Schema);
        b.HasKey(x => x.Id);
        b.Property(x => x.Name).HasMaxLength(80).IsRequired();
        b.HasMany(x => x.Rates).WithOne().HasForeignKey(r => r.ZoneId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class ShippingRateConfiguration : IEntityTypeConfiguration<ShippingRate>
{
    public void Configure(EntityTypeBuilder<ShippingRate> b)
    {
        b.ToTable("shipping_rates", ShopDbContext.Schema);
        b.HasKey(x => x.Id);
        b.Property(x => x.Method).HasMaxLength(20).IsRequired();
        b.HasIndex(x => new { x.ZoneId, x.Method, x.MaxWeightGrams }).IsUnique();
    }
}

internal sealed class OrderConfiguration : IEntityTypeConfiguration<Order>
{
    public void Configure(EntityTypeBuilder<Order> b)
    {
        b.ToTable("orders", ShopDbContext.Schema);
        b.HasKey(x => x.Id);
        b.Property(x => x.Reference).HasMaxLength(20).IsRequired();
        b.HasIndex(x => x.Reference).IsUnique();
        b.Property(x => x.Status).HasMaxLength(20).IsRequired();
        b.Property(x => x.Name).HasMaxLength(120).IsRequired();
        b.Property(x => x.Email).HasMaxLength(254).IsRequired();
        b.Property(x => x.Phone).HasMaxLength(20);
        b.Property(x => x.Locale).HasMaxLength(5).IsRequired();
        b.Property(x => x.Method).HasMaxLength(20).IsRequired();
        b.Property(x => x.Carrier).HasMaxLength(40);
        b.Property(x => x.TrackingNumber).HasMaxLength(60);
        b.Property(x => x.CancelReason).HasMaxLength(300);
        b.Property(x => x.TrackingTokenHash).HasMaxLength(64).IsRequired();
        b.HasIndex(x => x.TrackingTokenHash).IsUnique();
        b.Property(x => x.TrackingTokenProtected).HasMaxLength(400).IsRequired();
        b.Property(x => x.GiftMessage).HasMaxLength(300);
        b.Property(x => x.Note).HasMaxLength(1000);
        b.Property(x => x.Version).IsRowVersion();
        b.Jsonb(x => x.Address);
        b.Jsonb(x => x.Checklist);
        b.HasMany(x => x.Lines).WithOne().HasForeignKey(l => l.OrderId).OnDelete(DeleteBehavior.Cascade);
        b.HasMany(x => x.History).WithOne().HasForeignKey(h => h.OrderId).OnDelete(DeleteBehavior.Cascade);
        b.HasIndex(x => new { x.Status, x.CreatedAtUtc });
        b.HasIndex(x => new { x.Email, x.CreatedAtUtc });
    }
}

internal sealed class OrderLineConfiguration : IEntityTypeConfiguration<OrderLine>
{
    public void Configure(EntityTypeBuilder<OrderLine> b)
    {
        b.ToTable("order_lines", ShopDbContext.Schema);
        b.HasKey(x => x.Id);
        b.Property(x => x.Title).HasMaxLength(200).IsRequired();
        b.Property(x => x.Option).HasMaxLength(120);
        b.Property(x => x.Sku).HasMaxLength(40).IsRequired();
    }
}

internal sealed class OrderStatusChangeConfiguration : IEntityTypeConfiguration<OrderStatusChange>
{
    public void Configure(EntityTypeBuilder<OrderStatusChange> b)
    {
        b.ToTable("status_changes", ShopDbContext.Schema);
        b.HasKey(x => x.Id);
        b.Property(x => x.FromStatus).HasMaxLength(20);
        b.Property(x => x.ToStatus).HasMaxLength(20).IsRequired();
        b.Property(x => x.Reason).HasMaxLength(300);
    }
}

internal sealed class ShopReferenceCounterConfiguration : IEntityTypeConfiguration<ShopReferenceCounter>
{
    public void Configure(EntityTypeBuilder<ShopReferenceCounter> b)
    {
        b.ToTable("reference_counters", ShopDbContext.Schema);
        b.HasKey(x => x.Month);
        b.Property(x => x.Month).HasMaxLength(4);
    }
}
