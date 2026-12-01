using System.Globalization;
using LalibelaWonders.Modules.Payments.Contracts;
using LalibelaWonders.Modules.Payments.Infrastructure;
using LalibelaWonders.Modules.Payments.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Localization;
using LalibelaWonders.Shared.Notifications;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace LalibelaWonders.Modules.Payments.Commands;

/// <summary>Recording payments and refunds, the second person's confirmation, and payment instructions
/// (docs/modules/payments/workflows.md).</summary>
internal sealed class PaymentCommandHandlers(Ledger ledger, IConfiguration configuration, IStaffDirectory staff, IStaffNames names, IDataProtectionProvider protection)
{
    private const string Entity = "payment";
    private int ConfirmAboveUsdCents => (int)(configuration.GetValue("Payments:ConfirmAboveUsd", 2000m) * 100);

    public Task<IResult> RecordPaymentAsync(Caller caller, RecordPaymentRequest r, CancellationToken ct) =>
        RecordAsync(caller, PaymentKinds.Payment, r.OwnerType, r.OwnerId, r.AmountCents, r.Currency, r.RateToUsd, r.Method, r.Reference, r.ReceivedOn, r.Note, ct);

    public Task<IResult> RecordRefundAsync(Caller caller, RecordRefundRequest r, CancellationToken ct) =>
        RecordAsync(caller, PaymentKinds.Refund, r.OwnerType, r.OwnerId, r.AmountCents, r.Currency, r.RateToUsd, r.Method, r.Reference, r.ReceivedOn, r.Reason, ct);

    private async Task<IResult> RecordAsync(Caller caller, string kind, string? ownerType, Guid ownerId, int amountCents, string? currency, decimal? rate,
        string? method, string? reference, DateOnly? receivedOn, string? note, CancellationToken ct)
    {
        if (!caller.HasPermission(PaymentsPermissionCodes.Record)) return ApiResults.Forbidden();
        var db = ledger.Db;
        var errors = new Dictionary<string, string[]>();
        var owner = await db.Requests.AsNoTracking().Where(q => q.OwnerType == ownerType && q.OwnerId == ownerId).Select(q => q.OwnerReference).FirstOrDefaultAsync(ct);
        if (owner is null) return ApiResults.NotFound("Nothing is owed on that booking yet: send a quote first.");
        if (amountCents is <= 0 or > 100_000_000) errors["amountCents"] = ["More than 0."];
        var cur = currency?.Trim().ToUpperInvariant() ?? "USD";
        if (!Currencies.All.Contains(cur)) errors["currency"] = [$"One of {string.Join(", ", Currencies.All)}."];
        var usdRate = cur == "USD" ? 1m : rate ?? 0m;
        if (cur != "USD" && usdRate is <= 0m or > 1000m) errors["rateToUsd"] = ["How many US dollars one unit was worth when received, for example 1.08 for EUR."];
        if (method is null || !PaymentMethods.All.Contains(method)) errors["method"] = [$"One of {string.Join(", ", PaymentMethods.All)}."];
        var refText = Blank(reference);
        if (kind == PaymentKinds.Payment && refText is null) errors["reference"] = ["The bank's transaction id or the receipt number."];
        if (refText?.Length > 80) errors["reference"] = ["At most 80 characters."];
        var today = DateOnly.FromDateTime(ledger.Now.UtcDateTime.AddHours(3)); // Addis Ababa
        receivedOn ??= today; // left empty: it arrived today
        if (receivedOn is not { } day || day > today || day < today.AddYears(-2)) errors["receivedOn"] = ["The day it arrived: today or before, within two years."];
        var text = Blank(note);
        if (kind == PaymentKinds.Refund && text is null) errors["note"] = ["Why the money is given back."];
        if (text?.Length > 500) errors["note"] = ["At most 500 characters."];
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);

        var usdCents = (int)Math.Round(amountCents * usdRate, MidpointRounding.AwayFromZero);
        if (usdCents <= 0) return ApiResults.Validation("That comes to nothing in US dollars.", new Dictionary<string, string[]> { ["amountCents"] = ["Too small."] });
        var paid = await ledger.PaidAsync(ownerType!, ownerId, ct);
        if (kind == PaymentKinds.Refund && usdCents > paid) return ApiResults.Validation($"A refund can't be more than what is paid (USD {paid / 100m:N2}).", new Dictionary<string, string[]> { ["amountCents"] = ["More than what is paid."] });
        if (refText is not null && kind == PaymentKinds.Payment
            && await db.Payments.AnyAsync(p => p.OwnerType == ownerType && p.OwnerId == ownerId && p.Kind == PaymentKinds.Payment && p.Reference == refText && p.Status != PaymentStatus.Rejected, ct))
            return ApiResults.Conflict($"A payment with the reference {refText} is already recorded on {owner}.");

        var awaiting = usdCents >= ConfirmAboveUsdCents;
        var payment = new Payment
        {
            Id = Guid.CreateVersion7(), OwnerType = ownerType!, OwnerId = ownerId, OwnerReference = owner, Kind = kind, AmountCents = amountCents, Currency = cur,
            RateToUsd = usdRate, AmountUsdCents = usdCents, Method = method!, Reference = refText, ReceivedOn = receivedOn!.Value, Note = text,
            Status = awaiting ? PaymentStatus.AwaitingConfirmation : PaymentStatus.Counted, RecordedBy = caller.UserId, CreatedAtUtc = ledger.Now, UpdatedAtUtc = ledger.Now,
        };
        db.Payments.Add(payment);
        db.Audit(caller.UserId, kind == PaymentKinds.Refund ? PaymentsAuditActions.RefundRecorded : PaymentsAuditActions.PaymentRecorded, Entity, payment.Id.ToString(),
            AuditEntries.Details(new { ownerType, ownerId, owner, kind, amountCents, currency = cur, usdCents, method, reference = refText, status = payment.Status }));
        if (awaiting) await AskForConfirmationAsync(caller, payment, ct);
        else
        {
            var now = await ledger.PaidAsync(ownerType!, ownerId, ct);
            await ledger.SettleAsync(ownerType!, ownerId, now, ct);
            ledger.Raise(payment, now);
        }
        await db.SaveChangesAsync(ct);
        return ApiResults.Created(await ViewAsync(payment, ct), awaiting
            ? $"Recorded. From USD {ConfirmAboveUsdCents / 100:N0} a second person confirms it before it counts; they've been told."
            : kind == PaymentKinds.Refund ? "Refund recorded." : "Payment recorded and counted.");
    }

    public async Task<IResult> ConfirmAsync(Caller caller, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(PaymentsPermissionCodes.Confirm)) return ApiResults.Forbidden();
        var payment = await ledger.Db.Payments.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (payment is null) return ApiResults.NotFound("That payment doesn't exist.");
        if (payment.Status != PaymentStatus.AwaitingConfirmation) return ApiResults.Conflict("It isn't waiting for confirmation.");
        if (payment.RecordedBy == caller.UserId) return ApiResults.Forbidden("Someone other than who recorded it confirms it.");
        if (payment.Kind == PaymentKinds.Refund && payment.AmountUsdCents > await ledger.PaidAsync(payment.OwnerType, payment.OwnerId, ct))
            return ApiResults.Conflict("The refund is now more than what is paid. Reject it and record the right amount.");
        payment.Status = PaymentStatus.Counted;
        payment.ConfirmedBy = caller.UserId;
        payment.ConfirmedAtUtc = ledger.Now;
        payment.UpdatedAtUtc = ledger.Now;
        ledger.Db.Audit(caller.UserId, PaymentsAuditActions.PaymentConfirmed, Entity, id.ToString(), AuditEntries.Details(new { payment.OwnerReference, payment.Kind, payment.AmountUsdCents }));
        var paid = await ledger.PaidAsync(payment.OwnerType, payment.OwnerId, ct);
        await ledger.SettleAsync(payment.OwnerType, payment.OwnerId, paid, ct);
        ledger.Raise(payment, paid);
        await ledger.Db.SaveChangesAsync(ct);
        return ApiResults.Ok(await ViewAsync(payment, ct), "Confirmed. It counts now.");
    }

    public async Task<IResult> RejectAsync(Caller caller, Guid id, RejectRequest request, CancellationToken ct)
    {
        if (!caller.HasPermission(PaymentsPermissionCodes.Confirm)) return ApiResults.Forbidden();
        var payment = await ledger.Db.Payments.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (payment is null) return ApiResults.NotFound("That payment doesn't exist.");
        if (payment.Status != PaymentStatus.AwaitingConfirmation) return ApiResults.Conflict("Only a payment waiting for confirmation can be rejected.");
        var reason = Blank(request.Reason);
        if (reason is null || reason.Length > 300) return ApiResults.Validation("Say why, in at most 300 characters.", new Dictionary<string, string[]> { ["reason"] = ["Say why."] });
        payment.Status = PaymentStatus.Rejected;
        payment.RejectReason = reason;
        payment.ConfirmedBy = caller.UserId;
        payment.ConfirmedAtUtc = ledger.Now;
        payment.UpdatedAtUtc = ledger.Now;
        ledger.Db.Audit(caller.UserId, PaymentsAuditActions.PaymentRejected, Entity, id.ToString(), AuditEntries.Details(new { payment.OwnerReference, payment.Kind, payment.AmountUsdCents, reason }));
        await ledger.Db.SaveChangesAsync(ct);
        return ApiResults.Ok(await ViewAsync(payment, ct), "Rejected. It doesn't count.");
    }

    public async Task<IResult> SaveInstructionsAsync(Caller caller, string site, InstructionsRequest request, CancellationToken ct)
    {
        if (!caller.HasPermission(PaymentsPermissionCodes.SettingsManage)) return ApiResults.Forbidden();
        if (site is not ("travel" or "shop" or "news")) return ApiResults.NotFound("That site doesn't exist.");
        var db = ledger.Db;
        var x = await db.Instructions.FirstOrDefaultAsync(i => i.Site == site, ct);
        if (x is null) return ApiResults.NotFound("That site has no payment instructions row.");
        if (!uint.TryParse(request.Version, NumberStyles.None, CultureInfo.InvariantCulture, out var version)) return ApiResults.Validation("The version is missing.");
        if (version != x.Version) return ApiResults.Conflict("Someone else changed these instructions. Reload them and make your change again.");
        var errors = new Dictionary<string, string[]>();
        string? Field(string key, string? value, int max)
        {
            var v = Blank(value);
            if (v?.Length > max) errors[key] = [$"At most {max} characters."];
            return v;
        }
        var texts = new Dictionary<string, InstructionTexts>();
        foreach (var (locale, text) in request.Texts ?? [])
        {
            if (!Locales.IsLaunch(locale)) { errors[$"texts.{locale}"] = ["Unknown language."]; continue; }
            var t = Field($"texts.{locale}", text, 2_000);
            if (t is not null) texts[locale] = new InstructionTexts { Text = t };
        }
        var swift = Field("swift", request.Swift, 11)?.ToUpperInvariant();
        if (swift is not null && swift.Length is not (8 or 11)) errors["swift"] = ["SWIFT/BIC codes are 8 or 11 characters."];
        x.BankName = Field("bankName", request.BankName, 120);
        x.AccountName = Field("accountName", request.AccountName, 120);
        x.AccountNumber = Field("accountNumber", request.AccountNumber, 40);
        x.Iban = Field("iban", request.Iban, 34)?.Replace(" ", "", StringComparison.Ordinal).ToUpperInvariant();
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);
        x.Swift = swift;
        x.Translations = texts;
        x.UpdatedAtUtc = ledger.Now;
        db.Audit(caller.UserId, PaymentsAuditActions.InstructionsChanged, "payment_instructions", site, AuditEntries.Details(new { site, x.BankName, accountEnds = x.AccountNumber?[^Math.Min(4, x.AccountNumber.Length)..] }));
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return ApiResults.Conflict("Someone else changed these instructions. Reload them and make your change again.");
        }
        db.ChangeTracker.Clear();
        return ApiResults.Ok(Views.Instructions(await db.Instructions.AsNoTracking().FirstAsync(i => i.Site == site, ct)), "Saved. Quotes from now on show these instructions.");
    }

    private async Task AskForConfirmationAsync(Caller caller, Payment payment, CancellationToken ct)
    {
        var admin = configuration["Admin:PublicUrl"]?.TrimEnd('/') ?? "";
        var recorder = caller.UserId is { } u ? (await names.FindAsync([u], ct)).GetValueOrDefault(u)?.Name : null;
        foreach (var userId in await staff.WithPermissionAsync(PaymentsPermissionCodes.Confirm, ct))
        {
            if (userId == caller.UserId) continue;
            NotificationRequests.Stage(ledger.Db, protection, PaymentsNotifications.ConfirmationNeeded, new NotificationRecipient(userId, null, null), new Dictionary<string, string>
            {
                ["reference"] = payment.OwnerReference, ["kind"] = payment.Kind == PaymentKinds.Refund ? "refund" : "payment",
                ["amount"] = $"{payment.Currency} {payment.AmountCents / 100m:N2}", ["recordedBy"] = recorder ?? "Someone",
                ["link"] = $"{admin}/en/travel/bookings/{payment.OwnerId}?tab=payments",
            });
        }
    }

    private async Task<PaymentDto> ViewAsync(Payment p, CancellationToken ct) => (await Views.PaymentsAsync([p], names, ct))[0];

    private static string? Blank(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
