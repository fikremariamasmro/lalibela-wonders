using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;

namespace LalibelaWonders.Modules.Payments;

public static class PaymentsPermissionCodes
{
    public const string View = "payments.view";
    public const string Record = "payments.record";
    public const string Confirm = "payments.confirm";
    public const string SettingsManage = "payments.settings.manage";
}

internal sealed class PaymentsPermissions : IPermissionCatalog
{
    public IEnumerable<PermissionDefinition> Permissions =>
    [
        new(PaymentsPermissionCodes.View, "See what customers owe and have paid, payments and refunds", true, Roles.BookingsManager, Roles.ShopManager),
        new(PaymentsPermissionCodes.Record, "Record payments and refunds received", true, Roles.BookingsManager, Roles.ShopManager),
        new(PaymentsPermissionCodes.Confirm, "Confirm or reject a large payment or refund someone else recorded", true),
        new(PaymentsPermissionCodes.SettingsManage, "Change payment instructions (bank details)", true),
    ];
}

public static class PaymentKinds
{
    public const string Payment = "payment";
    public const string Refund = "refund";
}

public static class PaymentStatus
{
    public const string Counted = "counted";
    public const string AwaitingConfirmation = "awaiting_confirmation";
    public const string Rejected = "rejected";
}

public static class RequestKinds
{
    public const string Deposit = "deposit";
    public const string Balance = "balance";
    /// <summary>The whole amount at once: a shop order.</summary>
    public const string Full = "full";
    public static readonly IReadOnlyList<string> All = [Deposit, Balance, Full];
}

public static class RequestStatus
{
    public const string Open = "open";
    public const string Paid = "paid";
    public const string Cancelled = "cancelled";
}

public static class PaymentMethods
{
    public static readonly IReadOnlyList<string> All = ["bank_transfer", "card_link", "mobile_money", "cash", "other"];
}

public static class Currencies
{
    public static readonly IReadOnlyList<string> All = ["USD", "EUR", "GBP", "ETB"];
}

public static class PaymentsAuditActions
{
    public const string RequestCreated = "payments.request.created";
    public const string RequestCancelled = "payments.request.cancelled";
    public const string PaymentRecorded = "payments.payment.recorded";
    public const string RefundRecorded = "payments.refund.recorded";
    public const string PaymentConfirmed = "payments.payment.confirmed";
    public const string PaymentRejected = "payments.payment.rejected";
    public const string InstructionsChanged = "payments.instructions.changed";
}

internal sealed class PaymentsAuditCatalog : IAuditActionCatalog
{
    public IEnumerable<AuditActionDefinition> Actions =>
    [
        new(PaymentsAuditActions.RequestCreated, "Asked a customer to pay (from a quote)", AuditOutcome.Change),
        new(PaymentsAuditActions.RequestCancelled, "Cancelled a payment request (a new quote replaced it)", AuditOutcome.Warning),
        new(PaymentsAuditActions.PaymentRecorded, "Recorded a payment received", AuditOutcome.Success),
        new(PaymentsAuditActions.RefundRecorded, "Recorded a refund", AuditOutcome.Warning),
        new(PaymentsAuditActions.PaymentConfirmed, "Confirmed a large payment or refund", AuditOutcome.Success),
        new(PaymentsAuditActions.PaymentRejected, "Rejected a recorded payment or refund", AuditOutcome.Critical),
        new(PaymentsAuditActions.InstructionsChanged, "Changed the payment instructions (bank details)", AuditOutcome.Critical),
    ];
}

public static class PaymentsNotifications
{
    public const string ConfirmationNeeded = "payments.confirmation_needed";
}
