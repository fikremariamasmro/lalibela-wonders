using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Hosting;
using LalibelaWonders.Shared.Payments;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Bookings.Infrastructure;

/// <summary>Once an hour: balance reminders 7 days before they're due, staff told of tomorrow's trips, ended trips completed,
/// and a review request two days later (docs/modules/bookings/workflows.md#reminders-daily-job). Each is sent once.</summary>
internal sealed class RemindersJob(BookingStore store, BookingNotifier notify, IPaymentLedger ledger) : IRecurringJob
{
    public string Name => "bookings.reminders";
    public TimeSpan Interval => TimeSpan.FromHours(1);
    public int BatchSize => 100;

    public async Task<int> RunAsync(CancellationToken ct)
    {
        var db = store.Db;
        var today = store.Today;
        var handled = 0;

        // Balance due within 7 days (30 days before the start), not paid, not reminded today.
        var balanceHorizon = today.AddDays(37);
        foreach (var b in await db.Bookings.Where(b => (b.Status == BookingStatus.DepositPaid || b.Status == BookingStatus.Confirmed) && b.StartDate != null
            && b.StartDate <= balanceHorizon && b.StartDate > today && b.PaidCents < b.TotalCents && b.BalanceRemindedOn == null).Take(BatchSize).ToListAsync(ct))
        {
            var due = b.StartDate!.Value.AddDays(-30) > today ? b.StartDate.Value.AddDays(-30) : today;
            notify.Traveller(b, BookingsNotifications.BalanceReminder, new()
            {
                ["tour"] = BookingNotifier.TourText(b, b.Locale), ["balance"] = BookingNotifier.Money(b.TotalCents - b.PaidCents, b.Locale),
                ["balanceDue"] = BookingNotifier.Date(due, b.Locale), ["instructions"] = BookingNotifier.Instructions(await ledger.InstructionsAsync("travel", b.Locale, ct), b),
            });
            b.BalanceRemindedOn = today;
            handled++;
        }

        // Trips starting tomorrow: staff are told once.
        var tomorrow = today.AddDays(1);
        foreach (var b in await db.Bookings.Where(b => (b.Status == BookingStatus.Confirmed || b.Status == BookingStatus.DepositPaid) && b.StartDate == tomorrow && b.TomorrowNotifiedOn == null)
            .Take(BatchSize).ToListAsync(ct))
        {
            await notify.StaffAsync(BookingsPermissionCodes.View, BookingsNotifications.TripTomorrow, new()
                { ["reference"] = b.Reference, ["name"] = b.Name, ["tour"] = BookingNotifier.TourText(b, "en"), ["party"] = BookingNotifier.PartyText(b, "en"), ["link"] = notify.AdminLink(b) }, ct);
            b.TomorrowNotifiedOn = today;
            handled++;
        }

        // Ended trips are completed.
        foreach (var b in await db.Bookings.Where(b => b.Status == BookingStatus.Confirmed && b.EndDate != null && b.EndDate < today).Take(BatchSize).ToListAsync(ct))
        {
            store.Move(b, BookingStatus.Completed, null);
            db.Audit(null, BookingsAuditActions.Completed, "booking", b.Id.ToString(), AuditEntries.Details(new { b.Reference, automatic = true }));
            handled++;
        }

        // Two days after the end: one review request.
        var reviewDay = today.AddDays(-2);
        foreach (var b in await db.Bookings.Where(b => b.Status == BookingStatus.Completed && b.EndDate != null && b.EndDate <= reviewDay && b.ReviewRequestedAtUtc == null
            && b.EndDate >= reviewDay.AddDays(-14)).Take(BatchSize).ToListAsync(ct))
        {
            var (token, hash) = ReviewTokens.New();
            b.ReviewTokenHash = hash;
            b.ReviewTokenExpiresAtUtc = store.Now.Add(ReviewTokens.Lifetime);
            notify.Traveller(b, BookingsNotifications.ReviewRequest, new() { ["tour"] = BookingNotifier.TourText(b, b.Locale), ["review"] = notify.ReviewLink(b.Locale, token) });
            b.ReviewRequestedAtUtc = store.Now;
            handled++;
        }

        if (handled > 0) await db.SaveChangesAsync(ct);
        return handled < BatchSize ? 0 : handled;
    }
}
