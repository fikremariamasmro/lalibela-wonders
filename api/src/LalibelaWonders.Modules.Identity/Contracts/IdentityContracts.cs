namespace LalibelaWonders.Modules.Identity.Contracts;

/// <summary>Who is on the other end of a sign-in: the browser's user agent and address, as the admin server forwards them.</summary>
public sealed record ClientInfo(string? UserAgent, string? IpAddress);

public sealed record SignInRequest(string? Email, string? Password);
/// <summary>The next step after a password: <c>two-factor</c> (with its <c>Method</c>), <c>enroll</c> (with the
/// <c>Methods</c> on offer), or <c>done</c> with the tokens when no second factor is asked for.</summary>
public sealed record SignInStepResponse(string Step, string? Challenge, string? Method = null, IReadOnlyList<string>? Methods = null, SignedInResponse? SignedIn = null);
public sealed record ResendCodeRequest(string? Challenge);
public sealed record TwoFactorRequest(string? Challenge, string? Code, string? RecoveryCode);
public sealed record EnrollRequest(string? Challenge, string? Method);
/// <summary>Authenticator: the secret and its otpauth URI. Email: only the enrollment, a code having been emailed.</summary>
public sealed record EnrollResponse(string Method, string? Secret, string? OtpAuthUri, string Enrollment);
public sealed record StartTwoFactorRequest(string? Method);
public sealed record ConfirmTwoFactorRequest(string? Enrollment, string? Code);
public sealed record DisableTwoFactorRequest(string? Password);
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
    bool TwoFactorEnabled, int RecoveryCodesRemaining, DateTimeOffset? LastSignInAtUtc,
    string? TwoFactorMethod = null, string TwoFactorPolicy = "required", IReadOnlyList<string>? TwoFactorMethods = null);
public sealed record SessionResponse(Guid FamilyId, string? UserAgent, string? IpAddress, DateTimeOffset StartedAtUtc, DateTimeOffset LastUsedAtUtc, bool Current);

public sealed record InviteRequest(string? Email, string? FullName, IReadOnlyList<string>? Roles);
public sealed record SetRolesRequest(IReadOnlyList<string>? Roles);
public sealed record StaffUserResponse(Guid Id, string Email, string FullName, IReadOnlyList<string> Roles, string Status, bool TwoFactorEnabled,
    DateTimeOffset? LastSignInAtUtc, DateTimeOffset CreatedAtUtc);
public sealed record StaffListResponse(IReadOnlyList<StaffUserResponse> Items, string? NextCursor);
public sealed record RoleResponse(string Code, IReadOnlyList<string> Permissions);
