using System.Text.Json;
using LalibelaWonders.Modules.Payments.Persistence.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LalibelaWonders.Modules.Payments.Persistence.Configurations;

internal sealed class PaymentRequestConfiguration : IEntityTypeConfiguration<PaymentRequest>
{
    public void Configure(EntityTypeBuilder<PaymentRequest> builder)
    {
        builder.ToTable("payment_requests", PaymentsDbContext.Schema, t => t.HasCheckConstraint("ck_payment_requests_amount", "amount_usd_cents > 0"));
        builder.HasKey(x => x.Id);
        builder.Property(x => x.OwnerType).HasMaxLength(20).IsRequired();
        builder.Property(x => x.OwnerReference).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Kind).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Status).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Version).IsRowVersion();
        builder.HasIndex(x => new { x.OwnerType, x.OwnerId });
    }
}

internal sealed class PaymentConfiguration : IEntityTypeConfiguration<Payment>
{
    public void Configure(EntityTypeBuilder<Payment> builder)
    {
        builder.ToTable("payments", PaymentsDbContext.Schema, t => t.HasCheckConstraint("ck_payments_amount", "amount_cents > 0 AND amount_usd_cents > 0"));
        builder.HasKey(x => x.Id);
        builder.Property(x => x.OwnerType).HasMaxLength(20).IsRequired();
        builder.Property(x => x.OwnerReference).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Kind).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Currency).HasMaxLength(3).IsRequired();
        builder.Property(x => x.RateToUsd).HasPrecision(18, 8);
        builder.Property(x => x.Method).HasMaxLength(20).IsRequired();
        builder.Property(x => x.Reference).HasMaxLength(80);
        builder.Property(x => x.Note).HasMaxLength(500);
        builder.Property(x => x.Status).HasMaxLength(30).IsRequired();
        builder.Property(x => x.RejectReason).HasMaxLength(300);
        builder.Property(x => x.Version).IsRowVersion();
        builder.Ignore(x => x.Effect);
        builder.HasIndex(x => new { x.OwnerType, x.OwnerId, x.Reference }).IsUnique().HasFilter("kind = 'payment' AND reference IS NOT NULL AND status <> 'rejected'");
        builder.HasIndex(x => x.ReceivedOn);
        builder.HasIndex(x => x.Status);
    }
}

internal sealed class PaymentInstructionsConfiguration : IEntityTypeConfiguration<PaymentInstructions>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private static string Write(Dictionary<string, InstructionTexts> v) => JsonSerializer.Serialize(v, Json);
    private static Dictionary<string, InstructionTexts> Read(string s) => JsonSerializer.Deserialize<Dictionary<string, InstructionTexts>>(s, Json) ?? [];

    public void Configure(EntityTypeBuilder<PaymentInstructions> builder)
    {
        builder.ToTable("instructions", PaymentsDbContext.Schema);
        builder.HasKey(x => x.Site);
        builder.Property(x => x.Site).HasMaxLength(20);
        builder.Property(x => x.BankName).HasMaxLength(120);
        builder.Property(x => x.AccountName).HasMaxLength(120);
        builder.Property(x => x.AccountNumber).HasMaxLength(40);
        builder.Property(x => x.Swift).HasMaxLength(11);
        builder.Property(x => x.Iban).HasMaxLength(34);
        builder.Property(x => x.Translations).HasConversion(v => Write(v), s => Read(s),
            new ValueComparer<Dictionary<string, InstructionTexts>>((a, b) => Write(a!) == Write(b!), v => Write(v).GetHashCode(StringComparison.Ordinal), v => Read(Write(v))))
            .HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.Version).IsRowVersion();
        builder.Ignore(x => x.IsSet);
    }
}

internal sealed class ExchangeRateConfiguration : IEntityTypeConfiguration<ExchangeRate>
{
    public void Configure(EntityTypeBuilder<ExchangeRate> builder)
    {
        builder.ToTable("exchange_rates", PaymentsDbContext.Schema);
        builder.HasKey(x => x.Currency);
        builder.Property(x => x.Currency).HasMaxLength(3);
        builder.Property(x => x.PerUsd).HasPrecision(18, 8);
        builder.Property(x => x.Source).HasMaxLength(60).IsRequired();
    }
}
