namespace LalibelaWonders.Modules.Identity.Contracts;

/// <summary>Who is on the other end of a sign-in: the browser's user agent and address, as the admin server forwards them.</summary>
public sealed record ClientInfo(string? UserAgent, string? IpAddress);

public sealed record SignInRequest(string? Email, string? Password);
public sealed record SignInStepResponse(string Step, string Challenge);
public sealed record TwoFactorRequest(string? Challenge, string? Code, string? RecoveryCode);
public sealed record EnrollRequest(string? Challenge);
public sealed record EnrollResponse(string Secret, string OtpAuthUri, string Enrollment);
public sealed record EnrollConfirmRequest(string? Enrollment, string? Code);
public sealed record RefreshRequest(string? RefreshToken);
public sealed record PasswordResetRequest(string? Email);
public sealed record PasswordResetCompleteRequest(string? Token, string? NewPassword);
public sealed record AcceptInvitationRequest(string? Token, string? Password);

public sealed record TokenResponse(string AccessToken, DateTimeOffset AccessTokenExpiresAtUtc, string RefreshToken, DateTimeOffset RefreshTokenExpiresAtUtc);
public sealed record SignedInResponse(TokenResponse Tokens, int RecoveryCodesRemaining, IReadOnlyList<string>? RecoveryCodes = null);

public sealed record ChangePasswordRequest(string? CurrentPassword, string? NewPassword);
public sealed record RecoveryCodesRequest(string? Code);
public sealed record RecoveryCodesResponse(IReadOnlyList<string> RecoveryCodes);
public sealed record PushSubscriptionRequest(string? Endpoint, string? P256dh, string? Auth);

public sealed record MeResponse(Guid Id, string Email, string FullName, IReadOnlyList<string> Roles, IReadOnlyList<string> Permissions,
    bool TwoFactorEnabled, int RecoveryCodesRemaining, DateTimeOffset? LastSignInAtUtc);
public sealed record SessionResponse(Guid FamilyId, string? UserAgent, string? IpAddress, DateTimeOffset StartedAtUtc, DateTimeOffset LastUsedAtUtc, bool Current);

public sealed record InviteRequest(string? Email, string? FullName, IReadOnlyList<string>? Roles);
public sealed record SetRolesRequest(IReadOnlyList<string>? Roles);
public sealed record StaffUserResponse(Guid Id, string Email, string FullName, IReadOnlyList<string> Roles, string Status, bool TwoFactorEnabled,
    DateTimeOffset? LastSignInAtUtc, DateTimeOffset CreatedAtUtc);
public sealed record StaffListResponse(IReadOnlyList<StaffUserResponse> Items, string? NextCursor);
public sealed record RoleResponse(string Code, IReadOnlyList<string> Permissions);
