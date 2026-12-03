using LalibelaWonders.Modules.Payments.Persistence;
using LalibelaWonders.Modules.Payments.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Localization;
using LalibelaWonders.Shared.Payments;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Payments.Infrastructure;

/// <summary>What is owed and paid per owner, and the event that tells the owner's module (docs/modules/payments/domain-model.md).</summary>
internal sealed class Ledger(PaymentsDbContext db, TimeProvider clock) : IPaymentLedger
{
    public PaymentsDbContext Db => db;
    public DateTimeOffset Now => clock.GetUtcNow();

    /// <summary>Paid = counted payments less counted refunds, in USD cents, including changes not yet saved.</summary>
    public async Task<int> PaidAsync(string ownerType, Guid ownerId, CancellationToken ct)
    {
        var saved = await db.Payments.AsNoTracking().Where(p => p.OwnerType == ownerType && p.OwnerId == ownerId).ToListAsync(ct);
        var pending = db.ChangeTracker.Entries<Payment>().Select(e => e.Entity).Where(p => p.OwnerType == ownerType && p.OwnerId == ownerId).ToList();
        return saved.Where(s => pending.All(p => p.Id != s.Id)).Concat(pending).Sum(p => p.Effect);
    }

    /// <summary>Marks requests paid in order (deposit, then balance) as far as <paramref name="paid"/> reaches, and open again when it falls short.</summary>
    public async Task SettleAsync(string ownerType, Guid ownerId, int paid, CancellationToken ct)
    {
        var requests = await db.Requests.Where(r => r.OwnerType == ownerType && r.OwnerId == ownerId && r.Status != RequestStatus.Cancelled)
            .OrderBy(r => r.Kind == RequestKinds.Deposit ? 0 : 1).ThenBy(r => r.DueOn).ToListAsync(ct);
        var covered = 0;
        foreach (var r in requests)
        {
            covered += r.AmountUsdCents;
            var status = paid >= covered ? RequestStatus.Paid : RequestStatus.Open;
            if (r.Status != status) { r.Status = status; r.UpdatedAtUtc = Now; }
        }
    }

    /// <summary>Stages <c>payments.payment_recorded</c> for the owner's module, in the same save.</summary>
    public void Raise(Payment payment, int paid) =>
        db.Stage(PaymentEvents.RecordedFor(payment.OwnerType), AuditEntries.Details(new PaymentRecorded(payment.OwnerType, payment.OwnerId, payment.Id, payment.Kind, payment.AmountUsdCents, paid)));

    // ---- IPaymentLedger -----------------------------------------------------------------------------

    public async Task ReplaceRequestsAsync(string ownerType, Guid ownerId, string ownerReference, IReadOnlyList<LedgerRequest> requests, Guid? actor, CancellationToken ct)
    {
        var open = await db.Requests.Where(r => r.OwnerType == ownerType && r.OwnerId == ownerId && r.Status != RequestStatus.Cancelled).ToListAsync(ct);
        foreach (var r in open)
        {
            r.Status = RequestStatus.Cancelled;
            r.UpdatedAtUtc = Now;
            db.Audit(actor, PaymentsAuditActions.RequestCancelled, "payment_request", r.Id.ToString(), AuditEntries.Details(new { ownerType, ownerId, ownerReference, r.Kind, r.AmountUsdCents }));
        }
        foreach (var x in requests.Where(x => x.AmountUsdCents > 0))
        {
            var r = new PaymentRequest { Id = Guid.CreateVersion7(), OwnerType = ownerType, OwnerId = ownerId, OwnerReference = ownerReference, Kind = x.Kind,
                AmountUsdCents = x.AmountUsdCents, DueOn = x.DueOn, CreatedAtUtc = Now, UpdatedAtUtc = Now };
            db.Requests.Add(r);
            db.Audit(actor, PaymentsAuditActions.RequestCreated, "payment_request", r.Id.ToString(), AuditEntries.Details(new { ownerType, ownerId, ownerReference, r.Kind, r.AmountUsdCents, r.DueOn }));
        }
        await db.SaveChangesAsync(ct);
        await SettleAsync(ownerType, ownerId, await PaidAsync(ownerType, ownerId, ct), ct);
        await db.SaveChangesAsync(ct);
    }

    public Task<int> PaidUsdCentsAsync(string ownerType, Guid ownerId, CancellationToken ct) => PaidAsync(ownerType, ownerId, ct);

    public async Task<PaymentInstructionsText?> InstructionsAsync(string site, string locale, CancellationToken ct)
    {
        var x = await db.Instructions.AsNoTracking().FirstOrDefaultAsync(i => i.Site == site, ct);
        if (x is null || !x.IsSet) return null;
        var text = x.Translations.GetValueOrDefault(locale)?.Text ?? x.Translations.GetValueOrDefault(Locales.Default)?.Text;
        return new PaymentInstructionsText(x.BankName, x.AccountName, x.AccountNumber, x.Swift, x.Iban, text);
    }
}
