using System.Globalization;
using LalibelaWonders.Modules.Bookings.Persistence;
using LalibelaWonders.Modules.Bookings.Persistence.Entities;
using LalibelaWonders.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Bookings.Infrastructure;

/// <summary>Loading bookings, giving out references, and moving a booking along its statuses with a history row.</summary>
internal sealed class BookingStore(BookingsDbContext db, TimeProvider clock)
{
    public BookingsDbContext Db => db;
    public DateTimeOffset Now => clock.GetUtcNow();
    /// <summary>Today in Lalibela (UTC+3): the business's day for due dates and reminders.</summary>
    public DateOnly Today => DateOnly.FromDateTime(clock.GetUtcNow().ToOffset(TimeSpan.FromHours(3)).DateTime);

    public const string NotFound = "That booking doesn't exist.";
    public const string Stale = "Someone else changed this booking. Reload it and make your change again.";

    public Task<Booking?> FindAsync(Guid id, bool tracking, CancellationToken ct)
    {
        var q = db.Bookings.AsSplitQuery().Include(b => b.Quotes).ThenInclude(q => q.Lines).Include(b => b.Travellers).Include(b => b.History).Where(b => b.Id == id);
        return (tracking ? q : q.AsNoTracking()).FirstOrDefaultAsync(ct);
    }

    /// <summary>The next reference in the month, safe against two enquiries at once: <c>LW-2612-0007</c>.</summary>
    public async Task<string> NextReferenceAsync(CancellationToken ct)
    {
        var month = Today.ToString("yyMM", CultureInfo.InvariantCulture);
        var next = await db.Database.SqlQuery<int>($"""
            INSERT INTO bookings.reference_counters (month, last) VALUES ({month}, 1)
            ON CONFLICT (month) DO UPDATE SET last = bookings.reference_counters.last + 1
            RETURNING last AS "Value"
            """).ToListAsync(ct);
        return $"LW-{month}-{next[0]:D4}";
    }

    public static IResult? Guard(Booking booking, string? version)
    {
        if (!uint.TryParse(version, NumberStyles.None, CultureInfo.InvariantCulture, out var v)) return ApiResults.Validation("The version is missing.");
        return v != booking.Version ? ApiResults.Conflict(Stale) : null;
    }

    /// <summary>Moves the booking to <paramref name="to"/> and writes the history row.</summary>
    public void Move(Booking booking, string to, Guid? by, string? reason = null)
    {
        var change = new StatusChange { Id = Guid.CreateVersion7(), BookingId = booking.Id, FromStatus = booking.Status, ToStatus = to, Reason = reason, By = by, AtUtc = Now };
        db.StatusChanges.Add(change);
        booking.Status = to;
        booking.UpdatedAtUtc = Now;
    }
}
