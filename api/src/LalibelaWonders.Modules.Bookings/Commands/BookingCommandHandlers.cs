using LalibelaWonders.Modules.Bookings.Contracts;
using LalibelaWonders.Modules.Bookings.Infrastructure;
using LalibelaWonders.Modules.Bookings.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Catalog;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Localization;
using LalibelaWonders.Shared.Payments;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Bookings.Commands;

/// <summary>A booking's details, its quote, and moving it along: confirm, cancel, decline, complete (docs/modules/bookings/workflows.md).</summary>
internal sealed class BookingCommandHandlers(BookingStore store, BookingNotifier notify, BookingViews views, ICatalogLookup catalog, IPaymentLedger ledger)
{
    private const string Entity = "booking";

    public async Task<IResult> UpdateAsync(Caller caller, Guid id, UpdateBookingRequest r, CancellationToken ct)
    {
        if (!caller.HasPermission(BookingsPermissionCodes.Manage)) return ApiResults.Forbidden();
        var b = await store.FindAsync(id, tracking: true, ct);
        if (b is null) return ApiResults.NotFound(BookingStore.NotFound);
        if (BookingStore.Guard(b, r.Version) is { } refused) return refused;
        if (b.Status is BookingStatus.Completed or BookingStatus.Cancelled or BookingStatus.Declined) return ApiResults.Conflict("This booking is closed.");
        var errors = EnquiryRules.Check(new EnquiryRequest(r.Name, r.Email, r.Phone, r.Country, r.Locale, null, null, null, r.FlexibleDates, r.Adults, r.Children, r.Message, b.Interests, true, null), store.Today, false);
        if (r.StartDate is { } d && d < DateOnly.FromDateTime(b.CreatedAtUtc.UtcDateTime)) errors["startDate"] = ["Not before the enquiry came in."];
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);
        b.Name = r.Name!.Trim(); b.Email = r.Email!.Trim(); b.Phone = EnquiryRules.Blank(r.Phone); b.Country = EnquiryRules.Blank(r.Country)?.ToUpperInvariant();
        b.Locale = r.Locale!; b.StartDate = r.StartDate; b.FlexibleDates = r.FlexibleDates; b.Adults = r.Adults; b.Children = r.Children; b.Message = EnquiryRules.Blank(r.Message);
        b.AssignedTo = r.AssignedTo;
        b.UpdatedAtUtc = store.Now;
        store.Db.Audit(caller.UserId, BookingsAuditActions.Changed, Entity, id.ToString(), AuditEntries.Details(new { b.Reference, b.StartDate, b.Adults, b.Children, b.AssignedTo }));
        return await SaveAsync(caller, b, "Saved.", ct);
    }

    public async Task<IResult> SendQuoteAsync(Caller caller, Guid id, SendQuoteRequest r, CancellationToken ct)
    {
        if (!caller.HasPermission(BookingsPermissionCodes.Quote)) return ApiResults.Forbidden();
        var b = await store.FindAsync(id, tracking: true, ct);
        if (b is null) return ApiResults.NotFound(BookingStore.NotFound);
        if (BookingStore.Guard(b, r.Version) is { } refused) return refused;
        if (b.Status is not (BookingStatus.Enquiry or BookingStatus.Quoted)) return ApiResults.Conflict("A quote is sent to an enquiry, or to replace the last quote before the deposit is paid.");

        var errors = new Dictionary<string, string[]>();
        var lines = (r.Lines ?? []).Select(l => new { Description = EnquiryRules.Blank(l.Description), l.Quantity, l.UnitCents }).ToList();
        if (lines.Count is 0 or > 30) errors["lines"] = ["One to 30 lines."];
        for (var i = 0; i < lines.Count; i++)
        {
            var l = lines[i];
            if (l.Description is null || l.Description.Length > 200) errors[$"lines.{i}.description"] = ["What it is, at most 200 characters."];
            if (l.Quantity is < 1 or > 100) errors[$"lines.{i}.quantity"] = ["1 to 100."];
            if (l.UnitCents is < 0 or > 10_000_000) errors[$"lines.{i}.unitCents"] = ["From 0 to 100,000 dollars."];
        }
        if (r.StartDate is not { } start || start < store.Today) errors["startDate"] = ["The first day of the trip, from today."];
        if (r.EndDate is not { } end || r.StartDate is { } s0 && end < s0) errors["endDate"] = ["The last day, on or after the first."];
        if (r.Adults is < 1 or > 30) errors["adults"] = ["1 to 30 adults."];
        if (r.Children is < 0 or > 20) errors["children"] = ["0 to 20 children."];
        if (r.DepositPercent is < 10 or > 100) errors["depositPercent"] = ["10 to 100 percent."];
        if (r.ValidUntil is not { } valid || valid < store.Today || valid > store.Today.AddDays(90)) errors["validUntil"] = ["From today, within 90 days."];
        var note = EnquiryRules.Blank(r.Note);
        if (note?.Length > 2000) errors["note"] = ["At most 2,000 characters."];
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);
        var total = lines.Sum(l => l.Quantity * l.UnitCents);
        if (total <= 0) return ApiResults.Validation("The total is more than 0.", new Dictionary<string, string[]> { ["lines"] = ["The total is more than 0."] });
        var instructions = await ledger.InstructionsAsync("travel", b.Locale, ct);
        if (instructions is null) return ApiResults.Conflict("Fill in the payment instructions first (Tours & Travel › Site settings › Payment instructions): the quote email tells the traveller how to pay.");

        if (r.TourId is { } tourId && tourId != b.TourId && await catalog.TourPricingAsync(tourId, null, ct) is { } tour)
        {
            b.TourId = tour.Id; b.TourCode = tour.Code; b.TourTitle = tour.Titles.GetValueOrDefault(b.Locale) ?? tour.Titles.GetValueOrDefault(Locales.Default);
        }
        var deposit = (int)Math.Round(total * r.DepositPercent / 100m, MidpointRounding.AwayFromZero);
        var quote = new Quote
        {
            Id = Guid.CreateVersion7(), BookingId = b.Id, Number = b.Quotes.Count + 1, StartDate = r.StartDate!.Value, EndDate = r.EndDate!.Value, Adults = r.Adults, Children = r.Children,
            TotalCents = total, DepositPercent = r.DepositPercent, DepositCents = deposit, ValidUntil = r.ValidUntil!.Value, Note = note, SentAtUtc = store.Now, SentBy = caller.UserId,
            Lines = [.. lines.Select((l, i) => new QuoteLine { Id = Guid.CreateVersion7(), Position = i, Description = l.Description!, Quantity = l.Quantity, UnitCents = l.UnitCents, TotalCents = l.Quantity * l.UnitCents })],
        };
        foreach (var line in quote.Lines) line.QuoteId = quote.Id;
        store.Db.Quotes.Add(quote);
        b.StartDate = quote.StartDate; b.EndDate = quote.EndDate; b.Adults = quote.Adults; b.Children = quote.Children;
        b.TotalCents = total; b.DepositCents = deposit;
        b.AssignedTo ??= caller.UserId;
        store.Move(b, BookingStatus.Quoted, caller.UserId, b.Status == BookingStatus.Quoted ? $"Quote {quote.Number} replaces quote {quote.Number - 1}" : null);
        var balanceDue = quote.StartDate.AddDays(-30) > store.Today ? quote.StartDate.AddDays(-30) : store.Today;
        notify.Traveller(b, BookingsNotifications.QuoteSent, new()
        {
            ["tour"] = BookingNotifier.TourText(b, b.Locale), ["dates"] = BookingNotifier.Dates(b, b.Locale), ["party"] = BookingNotifier.PartyText(b, b.Locale),
            ["lines"] = string.Join("\n", quote.Lines.Select(l => $"- {l.Description}{(l.Quantity > 1 ? $" × {l.Quantity}" : "")}: {BookingNotifier.Money(l.TotalCents, b.Locale)}")),
            ["total"] = BookingNotifier.Money(total, b.Locale), ["deposit"] = BookingNotifier.Money(deposit, b.Locale), ["balance"] = BookingNotifier.Money(total - deposit, b.Locale),
            ["balanceDue"] = BookingNotifier.Date(balanceDue, b.Locale), ["validUntil"] = BookingNotifier.Date(quote.ValidUntil, b.Locale), ["note"] = note is null ? "" : $"{note}\n\n", // with its own paragraph break, so no gap when empty
            ["instructions"] = BookingNotifier.Instructions(instructions, b),
        });
        store.Db.Audit(caller.UserId, BookingsAuditActions.QuoteSent, Entity, id.ToString(), AuditEntries.Details(new { b.Reference, quote.Number, total, deposit, quote.ValidUntil }));
        var saved = await SaveAsync(caller, b, $"Quote {quote.Number} sent to {b.Email}.", ct);
        if (b.Status == BookingStatus.Quoted)
            await ledger.ReplaceRequestsAsync(BookingOwner.Type, b.Id, b.Reference,
                [new LedgerRequest("deposit", deposit, store.Today), new LedgerRequest("balance", total - deposit, balanceDue)], caller.UserId, ct);
        return saved;
    }

    public async Task<IResult> ConfirmAsync(Caller caller, Guid id, VersionRequest r, CancellationToken ct)
    {
        if (!caller.HasPermission(BookingsPermissionCodes.Manage)) return ApiResults.Forbidden();
        var b = await store.FindAsync(id, tracking: true, ct);
        if (b is null) return ApiResults.NotFound(BookingStore.NotFound);
        if (BookingStore.Guard(b, r.Version) is { } refused) return refused;
        if (b.Status != BookingStatus.DepositPaid) return ApiResults.Conflict("A booking is confirmed once its deposit is paid.");
        store.Move(b, BookingStatus.Confirmed, caller.UserId);
        var balanceDue = b.StartDate is { } s && s.AddDays(-30) > store.Today ? s.AddDays(-30) : store.Today;
        notify.Traveller(b, BookingsNotifications.BookingConfirmed, new()
        {
            ["tour"] = BookingNotifier.TourText(b, b.Locale), ["dates"] = BookingNotifier.Dates(b, b.Locale), ["party"] = BookingNotifier.PartyText(b, b.Locale),
            ["balance"] = BookingNotifier.Money(Math.Max(0, b.TotalCents - b.PaidCents), b.Locale), ["balanceDue"] = BookingNotifier.Date(balanceDue, b.Locale),
        });
        store.Db.Audit(caller.UserId, BookingsAuditActions.Confirmed, Entity, id.ToString(), AuditEntries.Details(new { b.Reference }));
        return await SaveAsync(caller, b, $"Confirmed. {b.Name} has been told.", ct);
    }

    public Task<IResult> CancelAsync(Caller caller, Guid id, ReasonRequest r, CancellationToken ct) =>
        CloseAsync(caller, id, r, BookingStatus.Cancelled, [BookingStatus.Quoted, BookingStatus.DepositPaid, BookingStatus.Confirmed], BookingsAuditActions.Cancelled,
            "Only a quoted, paid or confirmed booking can be cancelled; an enquiry is declined.", ct);

    public Task<IResult> DeclineAsync(Caller caller, Guid id, ReasonRequest r, CancellationToken ct) =>
        CloseAsync(caller, id, r, BookingStatus.Declined, [BookingStatus.Enquiry], BookingsAuditActions.Declined, "Only an enquiry can be declined.", ct);

    private async Task<IResult> CloseAsync(Caller caller, Guid id, ReasonRequest r, string to, string[] from, string action, string refusal, CancellationToken ct)
    {
        if (!caller.HasPermission(BookingsPermissionCodes.Manage)) return ApiResults.Forbidden();
        var b = await store.FindAsync(id, tracking: true, ct);
        if (b is null) return ApiResults.NotFound(BookingStore.NotFound);
        if (BookingStore.Guard(b, r.Version) is { } refused) return refused;
        if (!from.Contains(b.Status)) return ApiResults.Conflict(refusal);
        var reason = EnquiryRules.Blank(r.Reason);
        if (reason is null || reason.Length > 300) return ApiResults.Validation("Say why, in at most 300 characters.", new Dictionary<string, string[]> { ["reason"] = ["Say why."] });
        b.CancelReason = reason;
        store.Move(b, to, caller.UserId, reason);
        store.Db.Audit(caller.UserId, action, Entity, id.ToString(), AuditEntries.Details(new { b.Reference, reason, b.PaidCents }));
        var saved = await SaveAsync(caller, b, to == BookingStatus.Cancelled && b.PaidCents > 0 ? "Cancelled. Record any refund on the Payments tab." : "Done.", ct);
        if (to == BookingStatus.Cancelled) await ledger.ReplaceRequestsAsync(BookingOwner.Type, b.Id, b.Reference, [], caller.UserId, ct);
        return saved;
    }

    public async Task<IResult> CompleteAsync(Caller caller, Guid id, VersionRequest r, CancellationToken ct)
    {
        if (!caller.HasPermission(BookingsPermissionCodes.Manage)) return ApiResults.Forbidden();
        var b = await store.FindAsync(id, tracking: true, ct);
        if (b is null) return ApiResults.NotFound(BookingStore.NotFound);
        if (BookingStore.Guard(b, r.Version) is { } refused) return refused;
        if (b.Status != BookingStatus.Confirmed || b.EndDate is not { } end || end >= store.Today) return ApiResults.Conflict("A confirmed trip is completed after its last day.");
        store.Move(b, BookingStatus.Completed, caller.UserId);
        store.Db.Audit(caller.UserId, BookingsAuditActions.Completed, Entity, id.ToString(), AuditEntries.Details(new { b.Reference }));
        return await SaveAsync(caller, b, "Marked completed.", ct);
    }

    public async Task<IResult> SaveTravellersAsync(Caller caller, Guid id, TravellersRequest r, CancellationToken ct)
    {
        if (!caller.HasPermission(BookingsPermissionCodes.Manage)) return ApiResults.Forbidden();
        var b = await store.FindAsync(id, tracking: true, ct);
        if (b is null) return ApiResults.NotFound(BookingStore.NotFound);
        if (BookingStore.Guard(b, r.Version) is { } refused) return refused;
        var list = r.Travellers ?? [];
        var errors = new Dictionary<string, string[]>();
        if (list.Count > 50) errors["travellers"] = ["At most 50 travellers."];
        for (var i = 0; i < list.Count; i++)
        {
            var t = list[i];
            if (EnquiryRules.Blank(t.Name) is not { Length: <= 120 }) errors[$"travellers.{i}.name"] = ["The name, at most 120 characters."];
            if (EnquiryRules.Blank(t.Nationality) is { } n && (n.Length != 2 || !n.ToUpperInvariant().All(char.IsAsciiLetterUpper))) errors[$"travellers.{i}.nationality"] = ["Choose a country."];
            if (t.BirthDate is { } bd && (bd > store.Today || bd < store.Today.AddYears(-110))) errors[$"travellers.{i}.birthDate"] = ["A real date of birth."];
            if (EnquiryRules.Blank(t.Dietary)?.Length > 200) errors[$"travellers.{i}.dietary"] = ["At most 200 characters."];
            if (EnquiryRules.Blank(t.Notes)?.Length > 500) errors[$"travellers.{i}.notes"] = ["At most 500 characters."];
        }
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);
        foreach (var old in b.Travellers.ToList()) store.Db.Travellers.Remove(old);
        for (var i = 0; i < list.Count; i++)
        {
            var t = list[i];
            store.Db.Travellers.Add(new Traveller { Id = Guid.CreateVersion7(), BookingId = b.Id, Position = i, Name = t.Name!.Trim(), Nationality = EnquiryRules.Blank(t.Nationality)?.ToUpperInvariant(),
                BirthDate = t.BirthDate, Dietary = EnquiryRules.Blank(t.Dietary), Notes = EnquiryRules.Blank(t.Notes) });
        }
        b.UpdatedAtUtc = store.Now;
        store.Db.Audit(caller.UserId, BookingsAuditActions.TravellersChanged, Entity, id.ToString(), AuditEntries.Details(new { b.Reference, count = list.Count }));
        return await SaveAsync(caller, b, "Travellers saved.", ct);
    }

    private async Task<IResult> SaveAsync(Caller caller, Booking b, string message, CancellationToken ct)
    {
        try
        {
            await store.Db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return ApiResults.Conflict(BookingStore.Stale);
        }
        store.Db.ChangeTracker.Clear();
        return ApiResults.Ok(await views.DetailAsync(caller, (await store.FindAsync(b.Id, false, ct))!, ct), message);
    }
}

