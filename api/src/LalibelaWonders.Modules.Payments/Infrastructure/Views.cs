using System.Globalization;
using LalibelaWonders.Modules.Payments.Contracts;
using LalibelaWonders.Modules.Payments.Persistence.Entities;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Localization;

namespace LalibelaWonders.Modules.Payments.Infrastructure;

internal static class Views
{
    public static async Task<IReadOnlyList<PaymentDto>> PaymentsAsync(IReadOnlyList<Payment> payments, IStaffNames names, CancellationToken ct)
    {
        var ids = payments.SelectMany(p => new[] { p.RecordedBy, p.ConfirmedBy }).OfType<Guid>().Distinct().ToList();
        var found = await names.FindAsync(ids, ct);
        string? Name(Guid? id) => id is { } g ? found.GetValueOrDefault(g)?.Name : null;
        return [.. payments.Select(p => new PaymentDto(p.Id, p.OwnerType, p.OwnerId, p.OwnerReference, p.Kind, p.AmountCents, p.Currency, p.RateToUsd, p.AmountUsdCents,
            p.Method, p.Reference, p.ReceivedOn, p.Note, p.Status, p.RecordedBy, Name(p.RecordedBy), p.ConfirmedBy, Name(p.ConfirmedBy), p.ConfirmedAtUtc, p.RejectReason, p.CreatedAtUtc))];
    }

    public static InstructionsDto Instructions(PaymentInstructions x) => new(x.Site, x.BankName, x.AccountName, x.AccountNumber, x.Swift, x.Iban,
        Locales.Launch.ToDictionary(l => l, l => x.Translations.GetValueOrDefault(l)?.Text), x.Version.ToString(CultureInfo.InvariantCulture), x.UpdatedAtUtc);
}
