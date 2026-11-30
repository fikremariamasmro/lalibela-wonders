using System.Text.Json;
using LalibelaWonders.Modules.Catalog.Persistence.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LalibelaWonders.Modules.Catalog.Persistence.Configurations;

/// <summary>The <c>translations</c> jsonb column: texts keyed by locale, compared by their JSON so an
/// edit inside a locale is noticed.</summary>
internal static class TranslationsColumn
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static string Write(Dictionary<string, Texts> value) => JsonSerializer.Serialize(value, Json);

    public static Dictionary<string, Texts> Read(string json) => JsonSerializer.Deserialize<Dictionary<string, Texts>>(json, Json) ?? [];

    public static void Translations<T>(this EntityTypeBuilder<T> builder, System.Linq.Expressions.Expression<Func<T, Dictionary<string, Texts>>> property) where T : class =>
        builder.Property(property)
            .HasConversion(v => Write(v), s => Read(s),
                new ValueComparer<Dictionary<string, Texts>>((a, b) => Write(a!) == Write(b!), v => Write(v).GetHashCode(StringComparison.Ordinal), v => Read(Write(v))))
            .HasColumnType("jsonb")
            .IsRequired();
}

internal sealed class DestinationConfiguration : IEntityTypeConfiguration<Destination>
{
    public void Configure(EntityTypeBuilder<Destination> builder)
    {
        builder.ToTable("destinations", CatalogDbContext.Schema);
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Region).HasMaxLength(60);
        builder.Property(x => x.Latitude).HasPrecision(9, 6);
        builder.Property(x => x.Longitude).HasPrecision(9, 6);
        builder.Property(x => x.Status).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Version).IsRowVersion();
        builder.Translations(x => x.Translations);
        builder.HasIndex(x => new { x.Status, x.SortOrder });
        builder.HasMany(x => x.Attractions).WithOne().HasForeignKey(a => a.DestinationId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class AttractionConfiguration : IEntityTypeConfiguration<Attraction>
{
    public void Configure(EntityTypeBuilder<Attraction> builder)
    {
        builder.ToTable("attractions", CatalogDbContext.Schema);
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Kind).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Latitude).HasPrecision(9, 6);
        builder.Property(x => x.Longitude).HasPrecision(9, 6);
        builder.Translations(x => x.Translations);
    }
}

internal sealed class TourConfiguration : IEntityTypeConfiguration<Tour>
{
    public void Configure(EntityTypeBuilder<Tour> builder)
    {
        builder.ToTable("tours", CatalogDbContext.Schema, t =>
        {
            t.HasCheckConstraint("ck_tours_days", "days BETWEEN 1 AND 30 AND nights BETWEEN 0 AND 30");
            t.HasCheckConstraint("ck_tours_travellers", "min_travellers >= 1 AND max_travellers <= 60 AND min_travellers <= max_travellers");
            t.HasCheckConstraint("ck_tours_deposit", "deposit_percent IS NULL OR deposit_percent BETWEEN 10 AND 100");
        });
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Code).HasMaxLength(20).IsRequired();
        builder.HasIndex(x => x.Code).IsUnique();
        builder.Property(x => x.Mode).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Difficulty).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Status).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Version).IsRowVersion();
        builder.Translations(x => x.Translations);
        builder.HasIndex(x => new { x.Status, x.SortOrder });
        builder.HasIndex(x => x.Themes).HasAnnotation("Npgsql:IndexMethod", "gin"); // provider annotation by name: modules stay provider-agnostic
        builder.HasOne<Destination>().WithMany().HasForeignKey(x => x.StartDestinationId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne<Destination>().WithMany().HasForeignKey(x => x.EndDestinationId).OnDelete(DeleteBehavior.Restrict);
        builder.HasMany(x => x.Destinations).WithOne().HasForeignKey(d => d.TourId).OnDelete(DeleteBehavior.Cascade);
        builder.HasMany(x => x.Festivals).WithOne().HasForeignKey(f => f.TourId).OnDelete(DeleteBehavior.Cascade);
        builder.HasMany(x => x.Itinerary).WithOne().HasForeignKey(d => d.TourId).OnDelete(DeleteBehavior.Cascade);
        builder.HasMany(x => x.Faqs).WithOne().HasForeignKey(f => f.TourId).OnDelete(DeleteBehavior.Cascade);
        builder.HasMany(x => x.PriceTiers).WithOne().HasForeignKey(p => p.TourId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class TourDestinationConfiguration : IEntityTypeConfiguration<TourDestination>
{
    public void Configure(EntityTypeBuilder<TourDestination> builder)
    {
        builder.ToTable("tour_destinations", CatalogDbContext.Schema);
        builder.HasKey(x => new { x.TourId, x.DestinationId });
        builder.HasOne<Destination>().WithMany().HasForeignKey(x => x.DestinationId).OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class TourFestivalConfiguration : IEntityTypeConfiguration<TourFestival>
{
    public void Configure(EntityTypeBuilder<TourFestival> builder)
    {
        builder.ToTable("tour_festivals", CatalogDbContext.Schema);
        builder.HasKey(x => new { x.TourId, x.FestivalId });
        builder.HasOne<Festival>().WithMany().HasForeignKey(x => x.FestivalId).OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class TourDayConfiguration : IEntityTypeConfiguration<TourDay>
{
    public void Configure(EntityTypeBuilder<TourDay> builder)
    {
        builder.ToTable("tour_days", CatalogDbContext.Schema);
        builder.HasKey(x => x.Id);
        // Not unique in the database: renumbering days in one save would trip it. The API checks it, under the tour's version.
        builder.HasIndex(x => new { x.TourId, x.DayNumber });
        builder.HasOne<Destination>().WithMany().HasForeignKey(x => x.OvernightDestinationId).OnDelete(DeleteBehavior.Restrict);
        builder.Translations(x => x.Translations);
    }
}

internal sealed class TourFaqConfiguration : IEntityTypeConfiguration<TourFaq>
{
    public void Configure(EntityTypeBuilder<TourFaq> builder)
    {
        builder.ToTable("tour_faqs", CatalogDbContext.Schema);
        builder.HasKey(x => x.Id);
        builder.Translations(x => x.Translations);
    }
}

internal sealed class PriceTierConfiguration : IEntityTypeConfiguration<PriceTier>
{
    public void Configure(EntityTypeBuilder<PriceTier> builder)
    {
        builder.ToTable("price_tiers", CatalogDbContext.Schema, t => t.HasCheckConstraint("ck_price_tiers_price", "price_cents > 0"));
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => new { x.TourId, x.MinTravellers }).IsUnique();
    }
}

internal sealed class DepartureConfiguration : IEntityTypeConfiguration<Departure>
{
    public void Configure(EntityTypeBuilder<Departure> builder)
    {
        builder.ToTable("departures", CatalogDbContext.Schema, t =>
        {
            t.HasCheckConstraint("ck_departures_seats", "seats BETWEEN 1 AND 60 AND seats_held >= 0 AND seats_held <= seats");
            t.HasCheckConstraint("ck_departures_price", "price_cents > 0");
        });
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Status).HasMaxLength(20).IsRequired();
        builder.Property(x => x.CancelReason).HasMaxLength(300);
        builder.Property(x => x.Version).IsRowVersion();
        builder.Translations(x => x.Translations);
        builder.HasIndex(x => new { x.TourId, x.StartDate });
        builder.HasIndex(x => x.StartDate).HasFilter("status <> 'cancelled'");
        builder.HasOne<Tour>().WithMany().HasForeignKey(x => x.TourId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne<Festival>().WithMany().HasForeignKey(x => x.FestivalId).OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class SeatHoldConfiguration : IEntityTypeConfiguration<SeatHold>
{
    public void Configure(EntityTypeBuilder<SeatHold> builder)
    {
        builder.ToTable("seat_holds", CatalogDbContext.Schema, t => t.HasCheckConstraint("ck_seat_holds_seats", "seats >= 1"));
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Reference).HasMaxLength(64).IsRequired();
        builder.HasIndex(x => new { x.DepartureId, x.Reference }).IsUnique();
        builder.HasOne<Departure>().WithMany().HasForeignKey(x => x.DepartureId).OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class FestivalConfiguration : IEntityTypeConfiguration<Festival>
{
    public void Configure(EntityTypeBuilder<Festival> builder)
    {
        builder.ToTable("festivals", CatalogDbContext.Schema, t =>
        {
            t.HasCheckConstraint("ck_festivals_rule",
                "(rule = 'ethiopian' AND ethiopian_month BETWEEN 1 AND 13 AND ethiopian_day BETWEEN 1 AND 30) OR (rule = 'easter' AND easter_offset_days IS NOT NULL)");
            t.HasCheckConstraint("ck_festivals_length", "length_days BETWEEN 1 AND 14");
        });
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Code).HasMaxLength(40).IsRequired();
        builder.HasIndex(x => x.Code).IsUnique();
        builder.Property(x => x.Rule).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Status).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Version).IsRowVersion();
        builder.Translations(x => x.Translations);
        builder.HasIndex(x => new { x.Status, x.SortOrder });
        builder.HasMany(x => x.DateOverrides).WithOne().HasForeignKey(o => o.FestivalId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class FestivalDateOverrideConfiguration : IEntityTypeConfiguration<FestivalDateOverride>
{
    public void Configure(EntityTypeBuilder<FestivalDateOverride> builder)
    {
        builder.ToTable("festival_date_overrides", CatalogDbContext.Schema, t => t.HasCheckConstraint("ck_festival_date_overrides_range", "end_date >= start_date"));
        builder.HasKey(x => new { x.FestivalId, x.GregorianYear });
        builder.Property(x => x.Note).HasMaxLength(200);
    }
}

internal sealed class SlugConfiguration : IEntityTypeConfiguration<Slug>
{
    public void Configure(EntityTypeBuilder<Slug> builder)
    {
        builder.ToTable("slugs", CatalogDbContext.Schema);
        builder.HasKey(x => x.Id);
        builder.Property(x => x.EntityType).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Locale).HasMaxLength(5).IsRequired();
        builder.Property(x => x.Value).HasColumnName("slug").HasMaxLength(80).IsRequired();
        builder.HasIndex(x => new { x.EntityType, x.Locale, x.Value }).IsUnique();
        builder.HasIndex(x => new { x.EntityType, x.EntityId, x.Locale }).IsUnique().HasFilter("is_current");
    }
}
