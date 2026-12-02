using LalibelaWonders.Modules.Bookings.Persistence.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LalibelaWonders.Modules.Bookings.Persistence.Configurations;

internal sealed class BookingConfiguration : IEntityTypeConfiguration<Booking>
{
    public void Configure(EntityTypeBuilder<Booking> builder)
    {
        builder.ToTable("bookings", BookingsDbContext.Schema);
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Reference).HasMaxLength(20).IsRequired();
        builder.HasIndex(x => x.Reference).IsUnique();
        builder.Property(x => x.Status).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Source).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Budget).HasMaxLength(20);
        builder.Property(x => x.Comfort).HasMaxLength(20);
        builder.Property(x => x.TourCode).HasMaxLength(20);
        builder.Property(x => x.TourTitle).HasMaxLength(120);
        builder.Property(x => x.Name).HasMaxLength(120).IsRequired();
        builder.Property(x => x.Email).HasMaxLength(254).IsRequired();
        builder.Property(x => x.Phone).HasMaxLength(20);
        builder.Property(x => x.Country).HasMaxLength(2);
        builder.Property(x => x.Locale).HasMaxLength(5).IsRequired();
        builder.Property(x => x.Message).HasMaxLength(2000);
        builder.Property(x => x.CancelReason).HasMaxLength(300);
        builder.Property(x => x.Version).IsRowVersion();
        builder.Property(x => x.ReviewTokenHash).HasMaxLength(64);
        builder.HasIndex(x => x.ReviewTokenHash).IsUnique().HasFilter("review_token_hash IS NOT NULL");
        builder.Ignore(x => x.Party);
        builder.HasIndex(x => new { x.Status, x.CreatedAtUtc });
        builder.HasIndex(x => x.StartDate);
        builder.HasIndex(x => new { x.Email, x.CreatedAtUtc });
        builder.HasMany(x => x.Quotes).WithOne().HasForeignKey(q => q.BookingId).OnDelete(DeleteBehavior.Cascade);
        builder.HasMany(x => x.Travellers).WithOne().HasForeignKey(t => t.BookingId).OnDelete(DeleteBehavior.Cascade);
        builder.HasMany(x => x.History).WithOne().HasForeignKey(h => h.BookingId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class QuoteConfiguration : IEntityTypeConfiguration<Quote>
{
    public void Configure(EntityTypeBuilder<Quote> builder)
    {
        builder.ToTable("quotes", BookingsDbContext.Schema);
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Note).HasMaxLength(2000);
        builder.HasIndex(x => new { x.BookingId, x.Number }).IsUnique();
        builder.HasMany(x => x.Lines).WithOne().HasForeignKey(l => l.QuoteId).OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class QuoteLineConfiguration : IEntityTypeConfiguration<QuoteLine>
{
    public void Configure(EntityTypeBuilder<QuoteLine> builder)
    {
        builder.ToTable("quote_lines", BookingsDbContext.Schema);
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Description).HasMaxLength(200).IsRequired();
    }
}

internal sealed class TravellerConfiguration : IEntityTypeConfiguration<Traveller>
{
    public void Configure(EntityTypeBuilder<Traveller> builder)
    {
        builder.ToTable("travellers", BookingsDbContext.Schema);
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Name).HasMaxLength(120).IsRequired();
        builder.Property(x => x.Nationality).HasMaxLength(2);
        builder.Property(x => x.Dietary).HasMaxLength(200);
        builder.Property(x => x.Notes).HasMaxLength(500);
    }
}

internal sealed class StatusChangeConfiguration : IEntityTypeConfiguration<StatusChange>
{
    public void Configure(EntityTypeBuilder<StatusChange> builder)
    {
        builder.ToTable("status_changes", BookingsDbContext.Schema);
        builder.HasKey(x => x.Id);
        builder.Property(x => x.FromStatus).HasMaxLength(20);
        builder.Property(x => x.ToStatus).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Reason).HasMaxLength(300);
        builder.HasIndex(x => new { x.BookingId, x.AtUtc });
    }
}

internal sealed class ReferenceCounterConfiguration : IEntityTypeConfiguration<ReferenceCounter>
{
    public void Configure(EntityTypeBuilder<ReferenceCounter> builder)
    {
        builder.ToTable("reference_counters", BookingsDbContext.Schema);
        builder.HasKey(x => x.Month);
        builder.Property(x => x.Month).HasMaxLength(4);
    }
}

internal sealed class ReviewConfiguration : IEntityTypeConfiguration<Review>
{
    public void Configure(EntityTypeBuilder<Review> builder)
    {
        builder.ToTable("reviews", BookingsDbContext.Schema);
        builder.HasKey(x => x.Id);
        builder.Property(x => x.TourTitle).HasMaxLength(200);
        builder.Property(x => x.DisplayName).HasMaxLength(80).IsRequired();
        builder.Property(x => x.Country).HasMaxLength(2);
        builder.Property(x => x.Locale).HasMaxLength(5).IsRequired();
        builder.Property(x => x.Title).HasMaxLength(120);
        builder.Property(x => x.Text).HasMaxLength(2000).IsRequired();
        builder.Property(x => x.Status).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Source).HasMaxLength(20).IsRequired();
        builder.Property(x => x.SourceNote).HasMaxLength(200);
        builder.Property(x => x.Version).IsRowVersion();
        builder.HasIndex(x => x.BookingId).IsUnique().HasFilter("booking_id IS NOT NULL");
        builder.HasIndex(x => new { x.Status, x.PublishedAtUtc });
        builder.HasIndex(x => new { x.TourId, x.Status });
        builder.ToTable(t => t.HasCheckConstraint("ck_reviews_rating", "rating BETWEEN 1 AND 5"));
    }
}
