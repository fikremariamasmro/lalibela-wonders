namespace LalibelaWonders.Shared.Notifications;

/// <summary>A browser's push subscription (RFC 8030 endpoint, RFC 8291 keys), base64url keys.</summary>
public sealed record PushTarget(Guid SubscriptionId, string Endpoint, string P256dh, string Auth);

/// <summary>One rendered message for one recipient on one channel. <paramref name="Address"/> is
/// the email address, or the push endpoint; <paramref name="Push"/> is set for push.</summary>
public sealed record ChannelMessage(Guid DeliveryId, string Channel, string Address, string? Subject, string TextBody, string? HtmlBody, string? Link,
    PushTarget? Push = null);

/// <summary>What happened. A <paramref name="Retryable"/> failure (timeout, busy server) is tried
/// again later; any other is final. <see cref="Throttled"/>: the provider refused because of how much
/// we send, so the channel pauses. <see cref="Gone"/>: the address no longer exists (an expired push subscription).</summary>
public sealed record ChannelResult(bool Delivered, bool Retryable, string Detail)
{
    public bool Throttled { get; init; }
    public bool Gone { get; init; }

    public static ChannelResult Sent(string detail) => new(true, false, detail);
    public static ChannelResult TryAgain(string detail) => new(false, true, detail);
    public static ChannelResult Rejected(string detail) => new(false, false, detail);
    public static ChannelResult Throttle(string detail) => new(false, true, detail) { Throttled = true };
    public static ChannelResult Expired(string detail) => new(false, false, detail) { Gone = true };
}

/// <summary>A way to send on one channel. Each is its own project referencing only Shared,
/// configured from the environment and registered by the worker (ADR 0010).</summary>
public interface INotificationSender
{
    string Channel { get; }

    /// <summary>A short name for the delivery log, e.g. "smtp".</summary>
    string Name { get; }

    Task<ChannelResult> SendAsync(ChannelMessage message, CancellationToken ct);
}

/// <summary>A staff member as Notifications needs them: where to reach them. Implemented by Identity.</summary>
public sealed record StaffContact(Guid UserId, string Email, string Name, bool Active, IReadOnlyList<PushTarget> PushSubscriptions);

public interface IStaffDirectory
{
    Task<StaffContact?> FindAsync(Guid userId, CancellationToken ct);

    /// <summary>Active staff whose roles grant <paramref name="permission"/>: who to tell about a new enquiry, a payment to confirm.</summary>
    Task<IReadOnlyList<Guid>> WithPermissionAsync(string permission, CancellationToken ct);

    Task<PushTarget?> FindPushSubscriptionAsync(Guid subscriptionId, CancellationToken ct);

    /// <summary>A push service said the subscription is gone (404/410).</summary>
    Task RemovePushSubscriptionAsync(Guid subscriptionId, CancellationToken ct);
}

/// <summary>Push services browsers subscribe with. Endpoints anywhere else are refused, so a
/// subscription can't make the server call an arbitrary address.</summary>
public static class PushServices
{
    private static readonly string[] Hosts = ["fcm.googleapis.com", "updates.push.services.mozilla.com", "push.services.mozilla.com"];
    private static readonly string[] HostSuffixes = [".push.apple.com", ".notify.windows.com", ".push.services.mozilla.com"];

    public static bool IsAllowed(string? endpoint) =>
        Uri.TryCreate(endpoint, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps && uri.IsDefaultPort
        && (Hosts.Contains(uri.Host, StringComparer.OrdinalIgnoreCase) || HostSuffixes.Any(s => uri.Host.EndsWith(s, StringComparison.OrdinalIgnoreCase)));
}
