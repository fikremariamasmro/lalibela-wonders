using System.Text.Json;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Outbox;
using LalibelaWonders.Shared.Payments;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Bookings.Infrastructure;

/// <summary>Carries out <c>payments.payment_recorded</c> for bookings: updates what is paid, moves a quoted booking whose
/// deposit is covered to <c>deposit_paid</c> and tells staff, and sends the traveller a receipt (docs/modules/bookings/workflows.md).</summary>
internal sealed class PaymentRecordedHandler(BookingStore store, BookingNotifier notify) : IOutboxHandler
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public string Type => PaymentEvents.RecordedFor(BookingOwner.Type);

    public async Task HandleAsync(OutboxMessage message, CancellationToken ct)
    {
        var e = JsonSerializer.Deserialize<PaymentRecorded>(message.Payload, Json);
        if (e is null || e.OwnerType != BookingOwner.Type) return;
        var b = await store.Db.Bookings.FirstOrDefaultAsync(x => x.Id == e.OwnerId, ct);
        if (b is null) return;
        b.PaidCents = e.PaidUsdCents;
        b.UpdatedAtUtc = store.Now;
        if (b.Status == BookingStatus.Quoted && b.DepositCents > 0 && b.PaidCents >= b.DepositCents)
        {
            store.Move(b, BookingStatus.DepositPaid, null);
            store.Db.Audit(null, BookingsAuditActions.DepositPaid, "booking", b.Id.ToString(), AuditEntries.Details(new { b.Reference, b.PaidCents, b.DepositCents }));
            await notify.StaffAsync(BookingsPermissionCodes.View, BookingsNotifications.DepositReceived,
                new() { ["reference"] = b.Reference, ["name"] = b.Name, ["tour"] = BookingNotifier.TourText(b, "en"), ["link"] = notify.AdminLink(b) }, ct);
        }
        if (e.Kind == "payment")
            notify.Traveller(b, BookingsNotifications.PaymentReceived, new()
            {
                ["amount"] = BookingNotifier.Money(e.AmountUsdCents, b.Locale), ["paid"] = BookingNotifier.Money(b.PaidCents, b.Locale),
                ["due"] = BookingNotifier.Money(Math.Max(0, b.TotalCents - b.PaidCents), b.Locale),
            });
        await store.Db.SaveChangesAsync(ct);
    }
}
