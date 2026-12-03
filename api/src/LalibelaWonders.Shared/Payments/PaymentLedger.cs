namespace LalibelaWonders.Shared.Payments;

/// <summary>Something a customer is asked to pay, as the owning module computes it (docs/modules/payments/domain-model.md).</summary>
public sealed record LedgerRequest(string Kind, int AmountUsdCents, DateOnly DueOn);

/// <summary>How to pay a site's business, in one language, for emails and the admin.</summary>
public sealed record PaymentInstructionsText(string? BankName, string? AccountName, string? AccountNumber, string? Swift, string? Iban, string? Text)
{
    /// <summary>The instructions as plain lines for an email.</summary>
    /// <summary>The bank details and the customer's reference, labelled in the customer's language, then the site's own text.</summary>
    public string AsText(string locale, string reference)
    {
        var l = PaymentLabels.For(locale);
        return string.Join("\n", new[]
        {
            BankName is null ? null : $"{l.Bank}: {BankName}", AccountName is null ? null : $"{l.AccountName}: {AccountName}",
            AccountNumber is null ? null : $"{l.AccountNumber}: {AccountNumber}", Swift is null ? null : $"SWIFT/BIC: {Swift}", Iban is null ? null : $"IBAN: {Iban}",
            $"{l.Reference}: {reference}", Text is null ? null : $"\n{Text}",
        }.Where(x => x is not null));
    }
}

/// <summary>How bank details are labelled in each launch language.</summary>
public sealed record PaymentLabels(string Bank, string AccountName, string AccountNumber, string Reference)
{
    public static PaymentLabels For(string locale) => locale switch
    {
        "de" => new("Bank", "Kontoinhaber", "Kontonummer", "Verwendungszweck"),
        "fr" => new("Banque", "Titulaire du compte", "Numéro de compte", "Référence à indiquer"),
        _ => new("Bank", "Account name", "Account number", "Reference to quote"),
    };
}

/// <summary>Payments' side for modules that sell (Bookings, later Shop), implemented by Payments. The server computes
/// every amount owed; the browser never sends one (ADR 0007).</summary>
public interface IPaymentLedger
{
    /// <summary>Replaces the owner's open requests with these (a new quote), saved and audited at once.</summary>
    Task ReplaceRequestsAsync(string ownerType, Guid ownerId, string ownerReference, IReadOnlyList<LedgerRequest> requests, Guid? actor, CancellationToken ct);

    /// <summary>What counted payments less counted refunds come to, in USD cents.</summary>
    Task<int> PaidUsdCentsAsync(string ownerType, Guid ownerId, CancellationToken ct);

    /// <summary>A site's instructions in a language (English when that language has no text); null when none are set.</summary>
    Task<PaymentInstructionsText?> InstructionsAsync(string site, string locale, CancellationToken ct);
}

/// <summary>Integration events Payments raises through the outbox.</summary>
public static class PaymentEvents
{
    /// <summary>What is paid on an owner changed: <c>payments.payment_recorded.{ownerType}</c> (booking, order), so each
    /// owning module handles its own and the outbox keeps one handler per message type. Payload <see cref="PaymentRecorded"/>.</summary>
    public static string RecordedFor(string ownerType) => $"payments.payment_recorded.{ownerType}";
}

/// <summary>The payload of <see cref="PaymentEvents.RecordedFor"/>: the payment that changed things, and the new total paid.</summary>
public sealed record PaymentRecorded(string OwnerType, Guid OwnerId, Guid PaymentId, string Kind, int AmountUsdCents, int PaidUsdCents);
