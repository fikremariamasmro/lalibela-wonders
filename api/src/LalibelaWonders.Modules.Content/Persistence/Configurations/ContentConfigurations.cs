using System.Text.Json;
using LalibelaWonders.Modules.Content.Persistence.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LalibelaWonders.Modules.Content.Persistence.Configurations;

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

internal sealed class PageConfiguration : IEntityTypeConfiguration<Page>
{
    public void Configure(EntityTypeBuilder<Page> builder)
    {
        builder.ToTable("pages", ContentDbContext.Schema, t => t.HasCheckConstraint("ck_pages_guide_on_travel", "kind <> 'guide' OR site = 'travel'"));
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Site).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Kind).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Key).HasMaxLength(40);
        builder.Property(x => x.Placement).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Status).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Version).IsRowVersion();
        builder.Jsonb(x => x.Translations);
        builder.HasIndex(x => new { x.Site, x.Key }).IsUnique().HasFilter("key IS NOT NULL");
        builder.HasIndex(x => new { x.Site, x.Status });
        builder.HasIndex(x => new { x.Site, x.Kind });
        builder.HasMany(x => x.Faqs).WithOne().HasForeignKey(f => f.PageId).OnDelete(DeleteBehavior.Cascade);
        builder.HasMany(x => x.Links).WithOne().HasForeignKey(l => l.PageId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class PageFaqConfiguration : IEntityTypeConfiguration<PageFaq>
{
    public void Configure(EntityTypeBuilder<PageFaq> builder)
    {
        builder.ToTable("page_faqs", ContentDbContext.Schema);
        builder.HasKey(x => x.Id);
        builder.Jsonb(x => x.Translations);
        builder.HasIndex(x => new { x.PageId, x.Position });
    }
}

internal sealed class PageLinkConfiguration : IEntityTypeConfiguration<PageLink>
{
    public void Configure(EntityTypeBuilder<PageLink> builder)
    {
        builder.ToTable("page_links", ContentDbContext.Schema);
        builder.HasKey(x => new { x.PageId, x.EntityType, x.EntityId });
        builder.Property(x => x.EntityType).HasMaxLength(20);
    }
}

internal sealed class PageSlugConfiguration : IEntityTypeConfiguration<PageSlug>
{
    public void Configure(EntityTypeBuilder<PageSlug> builder)
    {
        builder.ToTable("page_slugs", ContentDbContext.Schema);
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Site).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Locale).HasMaxLength(5).IsRequired();
        builder.Property(x => x.Value).HasColumnName("slug").HasMaxLength(80).IsRequired();
        builder.HasIndex(x => new { x.Site, x.Locale, x.Value }).IsUnique();
        builder.HasIndex(x => new { x.PageId, x.Locale }).IsUnique().HasFilter("is_current");
    }
}

internal sealed class SiteSettingsConfiguration : IEntityTypeConfiguration<SiteSettings>
{
    public void Configure(EntityTypeBuilder<SiteSettings> builder)
    {
        builder.ToTable("site_settings", ContentDbContext.Schema);
        builder.HasKey(x => x.Site);
        builder.Property(x => x.Site).HasMaxLength(20);
        builder.Property(x => x.BusinessName).HasMaxLength(120);
        builder.Property(x => x.LegalName).HasMaxLength(160);
        builder.Property(x => x.Phone).HasMaxLength(16);
        builder.Property(x => x.WhatsApp).HasMaxLength(16);
        builder.Property(x => x.Email).HasMaxLength(254);
        builder.Property(x => x.Street).HasMaxLength(160);
        builder.Property(x => x.Town).HasMaxLength(80);
        builder.Property(x => x.Region).HasMaxLength(80);
        builder.Property(x => x.Country).HasMaxLength(2);
        builder.Property(x => x.PostalCode).HasMaxLength(20);
        builder.Property(x => x.Latitude).HasPrecision(9, 6);
        builder.Property(x => x.Longitude).HasPrecision(9, 6);
        builder.Jsonb(x => x.OpeningHours);
        builder.Jsonb(x => x.Social);
        builder.Jsonb(x => x.Translations);
        builder.Property(x => x.Version).IsRowVersion();
    }
}

internal sealed class RedirectConfiguration : IEntityTypeConfiguration<Redirect>
{
    public void Configure(EntityTypeBuilder<Redirect> builder)
    {
        builder.ToTable("redirects", ContentDbContext.Schema);
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Site).HasMaxLength(20).IsRequired();
        builder.Property(x => x.FromPath).HasMaxLength(300).IsRequired();
        builder.Property(x => x.To).HasMaxLength(500).IsRequired();
        builder.Property(x => x.Source).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Note).HasMaxLength(200);
        builder.Property(x => x.Version).IsRowVersion();
        builder.HasIndex(x => new { x.Site, x.FromPath }).IsUnique();
    }
}
