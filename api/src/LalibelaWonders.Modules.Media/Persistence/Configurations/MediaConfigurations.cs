using LalibelaWonders.Modules.Media.Persistence.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LalibelaWonders.Modules.Media.Persistence.Configurations;

internal sealed class MediaAssetConfiguration : IEntityTypeConfiguration<MediaAsset>
{
    public void Configure(EntityTypeBuilder<MediaAsset> builder)
    {
        builder.ToTable("assets", MediaDbContext.Schema);
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Status).HasMaxLength(20).IsRequired();
        builder.Property(x => x.OriginalName).HasMaxLength(255).IsRequired();
        builder.Property(x => x.ContentHash).HasMaxLength(64).IsRequired();
        builder.Property(x => x.Scope).HasMaxLength(20).IsRequired();
        // The same file is one asset within a business; another business may keep its own copy.
        builder.HasIndex(x => new { x.Scope, x.ContentHash }).IsUnique();
        builder.Property(x => x.Color).HasMaxLength(7);
        builder.Property(x => x.Placeholder).HasMaxLength(2000);
        builder.Property(x => x.Credit).HasMaxLength(200);
        builder.Property(x => x.Failure).HasMaxLength(500);
        builder.Property(x => x.Version).IsRowVersion();
        builder.HasIndex(x => x.Status);
        builder.HasIndex(x => x.Tags).HasAnnotation("Npgsql:IndexMethod", "gin"); // provider annotation by name: modules stay provider-agnostic
        builder.Ignore(x => x.OriginalKey);
        builder.HasMany(x => x.Variants).WithOne().HasForeignKey(v => v.AssetId).OnDelete(DeleteBehavior.Cascade);
        builder.HasMany(x => x.Texts).WithOne().HasForeignKey(t => t.AssetId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class MediaVariantConfiguration : IEntityTypeConfiguration<MediaVariant>
{
    public void Configure(EntityTypeBuilder<MediaVariant> builder)
    {
        builder.ToTable("variants", MediaDbContext.Schema);
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Format).HasMaxLength(10).IsRequired();
        builder.Property(x => x.StorageKey).HasMaxLength(300).IsRequired();
        builder.HasIndex(x => new { x.AssetId, x.Revision, x.Format, x.Width }).IsUnique();
    }
}

internal sealed class MediaTextConfiguration : IEntityTypeConfiguration<MediaText>
{
    public void Configure(EntityTypeBuilder<MediaText> builder)
    {
        builder.ToTable("texts", MediaDbContext.Schema);
        builder.HasKey(x => new { x.AssetId, x.Locale });
        builder.Property(x => x.Locale).HasMaxLength(5);
        builder.Property(x => x.Alt).HasMaxLength(250);
        builder.Property(x => x.Caption).HasMaxLength(500);
    }
}
