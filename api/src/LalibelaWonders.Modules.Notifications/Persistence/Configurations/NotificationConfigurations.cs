using LalibelaWonders.Modules.Notifications.Persistence.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LalibelaWonders.Modules.Notifications.Persistence.Configurations;

public sealed class DeliveryConfiguration : IEntityTypeConfiguration<Delivery>
{
    public void Configure(EntityTypeBuilder<Delivery> builder)
    {
        builder.ToTable("deliveries", NotificationsDbContext.Schema);
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Event).HasMaxLength(100).IsRequired();
        builder.Property(x => x.Channel).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Address).HasMaxLength(320).IsRequired();
        builder.Property(x => x.Locale).HasMaxLength(10).IsRequired();
        builder.Property(x => x.Subject).HasMaxLength(300);
        builder.Property(x => x.Link).HasMaxLength(2000);
        builder.Property(x => x.Status).HasMaxLength(20).IsRequired();
        builder.Property(x => x.LastResult).HasMaxLength(500);
        builder.Property(x => x.Sender).HasMaxLength(40);
        builder.Property(x => x.CorrelationId).HasMaxLength(64);
        // The dispatcher's claim: moving the next attempt forward only wins if nobody else did.
        builder.Property(x => x.NextAttemptAtUtc).IsConcurrencyToken();
        builder.HasIndex(x => new { x.RequestId, x.Channel, x.Address }).IsUnique();
        builder.HasIndex(x => x.NextAttemptAtUtc).HasFilter("status = 'pending'");
        builder.HasIndex(x => x.CreatedAtUtc);
        builder.HasIndex(x => x.UserId);
    }
}

public sealed class InboxItemConfiguration : IEntityTypeConfiguration<InboxItem>
{
    public void Configure(EntityTypeBuilder<InboxItem> builder)
    {
        builder.ToTable("inbox_items", NotificationsDbContext.Schema);
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Event).HasMaxLength(100).IsRequired();
        builder.Property(x => x.Title).HasMaxLength(200).IsRequired();
        builder.Property(x => x.Body).HasMaxLength(1000).IsRequired();
        builder.Property(x => x.Link).HasMaxLength(2000);
        builder.HasIndex(x => new { x.UserId, x.RequestId }).IsUnique();
        builder.HasIndex(x => new { x.UserId, x.CreatedAtUtc });
        builder.HasIndex(x => x.UserId).HasFilter("read_at_utc IS NULL").HasDatabaseName("ix_inbox_items_unread");
    }
}

public sealed class PreferenceConfiguration : IEntityTypeConfiguration<Preference>
{
    public void Configure(EntityTypeBuilder<Preference> builder)
    {
        builder.ToTable("preferences", NotificationsDbContext.Schema);
        builder.HasKey(x => new { x.UserId, x.Event, x.Channel });
        builder.Property(x => x.Event).HasMaxLength(100);
        builder.Property(x => x.Channel).HasMaxLength(20);
    }
}
