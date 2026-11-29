using LalibelaWonders.Shared.Outbox;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LalibelaWonders.Shared.Persistence.Configurations;

public sealed class OutboxMessageConfiguration : IEntityTypeConfiguration<OutboxMessage>
{
    public void Configure(EntityTypeBuilder<OutboxMessage> builder)
    {
        builder.ToTable("messages", Schemas.Outbox);
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Type).HasMaxLength(100).IsRequired();
        builder.Property(x => x.Payload).HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.CorrelationId).HasMaxLength(64);
        builder.Property(x => x.LastError).HasMaxLength(2000);
        // The dispatcher's claim: an UPDATE that only wins while Attempts is unchanged.
        builder.Property(x => x.Attempts).IsConcurrencyToken();
        builder.HasIndex(x => x.NextAttemptAtUtc).HasFilter("processed_at_utc IS NULL AND failed_at_utc IS NULL");
    }
}
