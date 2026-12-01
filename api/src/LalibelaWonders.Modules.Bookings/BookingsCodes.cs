using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;

namespace LalibelaWonders.Modules.Bookings;

public static class BookingsPermissionCodes
{
    public const string View = "bookings.view";
    public const string Manage = "bookings.manage";
    public const string Quote = "bookings.quote";
}

internal sealed class BookingsPermissions : IPermissionCatalog
{
    public IEnumerable<PermissionDefinition> Permissions =>
    [
        new(BookingsPermissionCodes.View, "See enquiries and bookings, with travellers' contact details", true, Roles.BookingsManager, Roles.Guide),
        new(BookingsPermissionCodes.Manage, "Add enquiries, change details, confirm, cancel, decline and complete bookings, travellers", false, Roles.BookingsManager),
        new(BookingsPermissionCodes.Quote, "Price and send quotes", true, Roles.BookingsManager),
    ];
}

public static class BookingStatus
{
    public const string Enquiry = "enquiry";
    public const string Quoted = "quoted";
    public const string DepositPaid = "deposit_paid";
    public const string Confirmed = "confirmed";
    public const string Completed = "completed";
    public const string Cancelled = "cancelled";
    public const string Declined = "declined";

    public static readonly IReadOnlyList<string> All = [Enquiry, Quoted, DepositPaid, Confirmed, Completed, Cancelled, Declined];
    public static readonly IReadOnlyList<string> Open = [Enquiry, Quoted];
}

public static class BookingSources
{
    public const string WebTour = "web_tour";
    public const string WebContact = "web_contact";
    public const string WebBuilder = "web_builder";
    public const string Staff = "staff";
}

/// <summary>The trip builder's choices (docs/modules/bookings/domain-model.md#trip-builder).</summary>
public static class TripChoices
{
    /// <summary>Budget per person in US$, without international flights.</summary>
    public static readonly IReadOnlyList<string> Budgets = ["under_1500", "1500_3000", "3000_5000", "over_5000"];
    public static readonly IReadOnlyList<string> Comforts = ["simple", "comfort", "boutique"];
}

public static class BookingsAuditActions
{
    public const string EnquiryReceived = "bookings.booking.enquiry_received";
    public const string EnquiryAdded = "bookings.booking.enquiry_added";
    public const string Changed = "bookings.booking.changed";
    public const string QuoteSent = "bookings.quote.sent";
    public const string DepositPaid = "bookings.booking.deposit_paid";
    public const string Confirmed = "bookings.booking.confirmed";
    public const string Cancelled = "bookings.booking.cancelled";
    public const string Declined = "bookings.booking.declined";
    public const string Completed = "bookings.booking.completed";
    public const string TravellersChanged = "bookings.travellers.changed";
}

internal sealed class BookingsAuditCatalog : IAuditActionCatalog
{
    public IEnumerable<AuditActionDefinition> Actions =>
    [
        new(BookingsAuditActions.EnquiryReceived, "An enquiry came in from the tours site", AuditOutcome.Success),
        new(BookingsAuditActions.EnquiryAdded, "Added an enquiry by hand (WhatsApp, phone, email)", AuditOutcome.Success),
        new(BookingsAuditActions.Changed, "Changed a booking's details", AuditOutcome.Change),
        new(BookingsAuditActions.QuoteSent, "Sent a quote with payment instructions", AuditOutcome.Success),
        new(BookingsAuditActions.DepositPaid, "The deposit was paid", AuditOutcome.Success),
        new(BookingsAuditActions.Confirmed, "Confirmed a booking", AuditOutcome.Success),
        new(BookingsAuditActions.Cancelled, "Cancelled a booking", AuditOutcome.Warning),
        new(BookingsAuditActions.Declined, "Declined an enquiry", AuditOutcome.Warning),
        new(BookingsAuditActions.Completed, "Marked a trip completed", AuditOutcome.Success),
        new(BookingsAuditActions.TravellersChanged, "Changed a booking's travellers", AuditOutcome.Change),
    ];
}

public static class BookingsNotifications
{
    public const string EnquiryReceived = "bookings.enquiry_received";
    public const string EnquiryNew = "bookings.enquiry_new";
    public const string QuoteSent = "bookings.quote_sent";
    public const string PaymentReceived = "bookings.payment_received";
    public const string DepositReceived = "bookings.deposit_received";
    public const string BookingConfirmed = "bookings.booking_confirmed";
    public const string BalanceReminder = "bookings.balance_reminder";
    public const string TripTomorrow = "bookings.trip_tomorrow";
    public const string ReviewRequest = "bookings.review_request";
}

/// <summary>The owner type Payments knows bookings by.</summary>
public static class BookingOwner
{
    public const string Type = "booking";
}
