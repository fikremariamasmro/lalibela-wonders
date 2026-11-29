using System.Text.Json;
using LalibelaWonders.Shared.Persistence;
using Microsoft.AspNetCore.DataProtection;

namespace LalibelaWonders.Shared.Notifications;

/// <summary>Who a notification goes to: a staff user, or an email address with no account (a customer, an invitee before acceptance).</summary>
public sealed record NotificationRecipient(Guid? UserId, string? Email, string? Name);

/// <summary>The body of a <c>notifications.requested</c> outbox message. Fields travel encrypted
/// with the shared Data Protection key ring, because some carry links that act as credentials
/// (invitations, password resets). The Notifications module renders and sends them.</summary>
public sealed record NotificationRequest(string Event, NotificationRecipient Recipient, string Locale, string ProtectedFields, DateTimeOffset RequestedAtUtc);

public static class NotificationRequests
{
    public const string OutboxType = "notifications.requested";
    public const string ProtectorPurpose = "LalibelaWonders.Notifications.Fields.v1";

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    /// <summary>Stages a notification in the same save as the change that causes it.</summary>
    public static void Stage(ModuleDbContext db, IDataProtectionProvider protection, string eventCode, NotificationRecipient recipient,
        IReadOnlyDictionary<string, string> fields, string locale = "en")
    {
        var protectedFields = protection.CreateProtector(ProtectorPurpose).Protect(JsonSerializer.Serialize(fields, Json));
        var request = new NotificationRequest(eventCode, recipient, locale, protectedFields, DateTimeOffset.UtcNow);
        db.Stage(OutboxType, JsonSerializer.Serialize(request, Json));
    }

    public static NotificationRequest Read(string payload) =>
        JsonSerializer.Deserialize<NotificationRequest>(payload, Json) ?? throw new InvalidOperationException("Empty notification request.");

    public static IReadOnlyDictionary<string, string> Fields(IDataProtectionProvider protection, NotificationRequest request) =>
        JsonSerializer.Deserialize<Dictionary<string, string>>(protection.CreateProtector(ProtectorPurpose).Unprotect(request.ProtectedFields), Json) ?? [];
}
