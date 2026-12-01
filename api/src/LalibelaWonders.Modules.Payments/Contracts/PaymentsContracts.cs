namespace LalibelaWonders.Modules.Payments.Contracts;

public sealed record RecordPaymentRequest(string? OwnerType, Guid OwnerId, int AmountCents, string? Currency, decimal? RateToUsd, string? Method, string? Reference, DateOnly? ReceivedOn, string? Note);
public sealed record RecordRefundRequest(string? OwnerType, Guid OwnerId, int AmountCents, string? Currency, decimal? RateToUsd, string? Method, string? Reference, DateOnly? ReceivedOn, string? Reason);
public sealed record RejectRequest(string? Reason);
public sealed record InstructionsRequest(string? Version, string? BankName, string? AccountName, string? AccountNumber, string? Swift, string? Iban, Dictionary<string, string?>? Texts);

public sealed record PaymentDto(
    Guid Id, string OwnerType, Guid OwnerId, string OwnerReference, string Kind, int AmountCents, string Currency, decimal RateToUsd, int AmountUsdCents,
    string Method, string? Reference, DateOnly ReceivedOn, string? Note, string Status, Guid? RecordedBy, string? RecordedByName, Guid? ConfirmedBy, string? ConfirmedByName,
    DateTimeOffset? ConfirmedAtUtc, string? RejectReason, DateTimeOffset CreatedAtUtc);
public sealed record RequestDto(Guid Id, string Kind, int AmountUsdCents, DateOnly DueOn, string Status);
public sealed record LedgerDto(string OwnerType, Guid OwnerId, IReadOnlyList<RequestDto> Requests, IReadOnlyList<PaymentDto> Payments, int PaidUsdCents, int DueUsdCents, int AwaitingUsdCents, int ConfirmAboveUsdCents);
public sealed record PaymentPage(IReadOnlyList<PaymentDto> Items, int Total);
public sealed record InstructionsDto(string Site, string? BankName, string? AccountName, string? AccountNumber, string? Swift, string? Iban, IReadOnlyDictionary<string, string?> Texts, string Version, DateTimeOffset UpdatedAtUtc);
public sealed record RatesDto(string Base, IReadOnlyDictionary<string, decimal> Rates, DateTimeOffset? UpdatedAtUtc);
