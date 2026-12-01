using System.Text.Json.Serialization;

namespace LalibelaWonders.Modules.Payments.Persistence.Entities;

/// <summary>Something a customer is asked to pay (docs/modules/payments/domain-model.md).</summary>
public sealed class PaymentRequest
{
    public Guid Id { get; set; }
    public string OwnerType { get; set; } = string.Empty;
    public Guid OwnerId { get; set; }
    public string OwnerReference { get; set; } = string.Empty;
    public string Kind { get; set; } = RequestKinds.Deposit;
    public int AmountUsdCents { get; set; }
    public DateOnly DueOn { get; set; }
    public string Status { get; set; } = RequestStatus.Open;
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public uint Version { get; set; }
}

/// <summary>Money received, or given back.</summary>
public sealed class Payment
{
    public Guid Id { get; set; }
    public string OwnerType { get; set; } = string.Empty;
    public Guid OwnerId { get; set; }
    public string OwnerReference { get; set; } = string.Empty;
    public string Kind { get; set; } = PaymentKinds.Payment;
    public int AmountCents { get; set; }
    public string Currency { get; set; } = "USD";
    public decimal RateToUsd { get; set; } = 1m;
    public int AmountUsdCents { get; set; }
    public string Method { get; set; } = "bank_transfer";
    public string? Reference { get; set; }
    public DateOnly ReceivedOn { get; set; }
    public string? Note { get; set; }
    public string Status { get; set; } = PaymentStatus.Counted;
    public Guid? RecordedBy { get; set; }
    public Guid? ConfirmedBy { get; set; }
    public DateTimeOffset? ConfirmedAtUtc { get; set; }
    public string? RejectReason { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public uint Version { get; set; }

    /// <summary>What this adds to what is paid: a counted payment adds, a counted refund takes away, anything else nothing.</summary>
    public int Effect => Status != PaymentStatus.Counted ? 0 : Kind == PaymentKinds.Refund ? -AmountUsdCents : AmountUsdCents;
}

public sealed record InstructionTexts
{
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Text { get; init; }
}

/// <summary>How to pay one site's business.</summary>
public sealed class PaymentInstructions
{
    public string Site { get; set; } = string.Empty;
    public string? BankName { get; set; }
    public string? AccountName { get; set; }
    public string? AccountNumber { get; set; }
    public string? Swift { get; set; }
    public string? Iban { get; set; }
    public Dictionary<string, InstructionTexts> Translations { get; set; } = [];
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public uint Version { get; set; }

    public bool IsSet => AccountNumber is not null || Iban is not null || Translations.Values.Any(t => t.Text is not null);
}

/// <summary>How many units of a currency one US dollar buys: for showing prices to visitors. Charges stay in US dollars.</summary>
public sealed class ExchangeRate
{
    public string Currency { get; set; } = string.Empty;
    public decimal PerUsd { get; set; }
    public string Source { get; set; } = string.Empty;
    public DateTimeOffset UpdatedAtUtc { get; set; }
}
