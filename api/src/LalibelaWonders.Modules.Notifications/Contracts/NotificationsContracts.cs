namespace LalibelaWonders.Modules.Notifications.Contracts;

public sealed record InboxItemResponse(Guid Id, string Event, string Title, string Body, string? Link, DateTimeOffset CreatedAtUtc, DateTimeOffset? ReadAtUtc);
public sealed record InboxPageResponse(IReadOnlyList<InboxItemResponse> Items, string? NextCursor, int Unread);
public sealed record UnreadCountResponse(int Unread);

public sealed record ChannelPreferenceResponse(string Channel, bool Enabled, bool Default, bool Locked);
public sealed record EventPreferenceResponse(string Event, string Description, IReadOnlyList<ChannelPreferenceResponse> Channels);
public sealed record PreferenceChange(string? Event, string? Channel, bool Enabled);
public sealed record SetPreferencesRequest(IReadOnlyList<PreferenceChange>? Changes);

public sealed record DeliveryResponse(Guid Id, string Event, string Channel, string Recipient, string Status, int Attempts, string? LastResult,
    string? Sender, DateTimeOffset CreatedAtUtc, DateTimeOffset? SentAtUtc, DateTimeOffset NextAttemptAtUtc);
public sealed record DeliveryPageResponse(IReadOnlyList<DeliveryResponse> Items, string? NextCursor);
public sealed record PushKeyResponse(string? PublicKey);
