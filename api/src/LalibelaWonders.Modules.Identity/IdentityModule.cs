using LalibelaWonders.Modules.Identity.Commands;
using LalibelaWonders.Modules.Identity.Contracts;
using LalibelaWonders.Modules.Identity.Infrastructure;
using LalibelaWonders.Modules.Identity.Persistence;
using LalibelaWonders.Modules.Identity.Queries;
using LalibelaWonders.Shared;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Hosting;
using LalibelaWonders.Shared.Http;
using LalibelaWonders.Shared.Notifications;
using LalibelaWonders.Shared.Observability;
using LalibelaWonders.Shared.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace LalibelaWonders.Modules.Identity;

/// <summary>Staff sign-in, two-factor, sessions and team management (docs/modules/identity).</summary>
public sealed class IdentityModule : IModule
{
    public string Code => "identity";

    public void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddSingleton(IdentityOptions.From(configuration));
        services.AddModuleDbContext<IdentityDbContext>();
        services.AddSingleton<IPermissionCatalog, IdentityPermissions>();
        services.AddSingleton<Passwords>();
        services.AddSingleton<Challenges>();
        services.AddSingleton<TwoFactorSecrets>();
        services.AddSingleton<IdentityNotifier>();
        services.AddScoped<PermissionResolver>();
        services.AddScoped<TokenIssuer>();
        services.AddScoped<SignInCommandHandlers>();
        services.AddScoped<AccountCommandHandlers>();
        services.AddScoped<EmailCodes>();
        services.AddScoped<TwoFactorSetup>();
        services.AddScoped<TeamCommandHandlers>();
        services.AddScoped<AccountQueryHandlers>();
        services.AddScoped<TeamQueryHandlers>();
        services.AddScoped<IStartupTask, BootstrapAdmin>();
        services.AddScoped<StaffDirectory>();
        services.AddScoped<IStaffDirectory>(sp => sp.GetRequiredService<StaffDirectory>());
        services.AddScoped<IStaffNames>(sp => sp.GetRequiredService<StaffDirectory>());
        services.AddSingleton<IAuditActionCatalog, IdentityAuditCatalog>();
        services.AddSingleton<INotificationCatalog, IdentityEvents>();
    }

    public void MapEndpoints(IEndpointRouteBuilder app)
    {
        var root = app.MapGroup("/api/v1/identity").WithTags("Identity");

        var signIn = root.MapGroup("").AllowAnonymous().RequireRateLimiting(RateLimitPolicies.SignIn);
        signIn.MapPost("/sign-in", (SignInRequest body, HttpContext http, SignInCommandHandlers h, CancellationToken ct) => h.SignInAsync(body, Client(http), ct));
        signIn.MapPost("/sign-in/two-factor/resend", (ResendCodeRequest body, SignInCommandHandlers h, CancellationToken ct) => h.ResendCodeAsync(body, ct));
        signIn.MapPost("/sign-in/two-factor", (TwoFactorRequest body, HttpContext http, SignInCommandHandlers h, CancellationToken ct) => h.TwoFactorAsync(body, Client(http), ct));
        signIn.MapPost("/two-factor/enroll", (EnrollRequest body, SignInCommandHandlers h, CancellationToken ct) => h.EnrollAsync(body, ct));
        signIn.MapPost("/two-factor/enroll/confirm", (EnrollConfirmRequest body, HttpContext http, SignInCommandHandlers h, CancellationToken ct) => h.ConfirmEnrollAsync(body, Client(http), ct));
        signIn.MapPost("/password-reset", (PasswordResetRequest body, SignInCommandHandlers h, CancellationToken ct) => h.RequestPasswordResetAsync(body, ct));
        signIn.MapPost("/password-reset/complete", (PasswordResetCompleteRequest body, SignInCommandHandlers h, CancellationToken ct) => h.CompletePasswordResetAsync(body, ct));
        signIn.MapPost("/invitations/accept", (AcceptInvitationRequest body, HttpContext http, SignInCommandHandlers h, CancellationToken ct) => h.AcceptInvitationAsync(body, Client(http), ct));

        // The refresh token is the credential; still limited, at the public-write rate.
        var session = root.MapGroup("").AllowAnonymous().RequireRateLimiting(RateLimitPolicies.PublicWrite);
        session.MapPost("/refresh", (RefreshRequest body, HttpContext http, SignInCommandHandlers h, CancellationToken ct) => h.RefreshAsync(body, Client(http), ct));
        session.MapPost("/sign-out", (RefreshRequest body, SignInCommandHandlers h, CancellationToken ct) => h.SignOutAsync(body, ct));

        var me = root.MapGroup("/me").RequireAuthorization();
        me.MapGet("", (HttpContext http, AccountQueryHandlers h, CancellationToken ct) => h.MeAsync(CallerOf(http), ct));
        me.MapPost("/password", (ChangePasswordRequest body, HttpContext http, AccountCommandHandlers h, CancellationToken ct) => h.ChangePasswordAsync(CallerOf(http), SessionOf(http), body, ct));
        me.MapPost("/recovery-codes", (RecoveryCodesRequest body, HttpContext http, AccountCommandHandlers h, CancellationToken ct) => h.RegenerateRecoveryCodesAsync(CallerOf(http), body, ct));
        me.MapPost("/two-factor", (StartTwoFactorRequest body, HttpContext http, AccountCommandHandlers h, CancellationToken ct) => h.StartTwoFactorAsync(CallerOf(http), body, ct));
        me.MapPost("/two-factor/confirm", (ConfirmTwoFactorRequest body, HttpContext http, AccountCommandHandlers h, CancellationToken ct) => h.ConfirmTwoFactorAsync(CallerOf(http), body, ct));
        me.MapPost("/two-factor/disable", (DisableTwoFactorRequest body, HttpContext http, AccountCommandHandlers h, CancellationToken ct) => h.DisableTwoFactorAsync(CallerOf(http), body, ct));
        me.MapPost("/two-factor/email-code", (HttpContext http, AccountCommandHandlers h, CancellationToken ct) => h.SendEmailCodeAsync(CallerOf(http), ct));
        me.MapGet("/sessions", (HttpContext http, AccountQueryHandlers h, CancellationToken ct) => h.SessionsAsync(CallerOf(http), SessionOf(http), ct));
        me.MapDelete("/sessions/{familyId:guid}", (Guid familyId, HttpContext http, AccountCommandHandlers h, CancellationToken ct) => h.RevokeSessionAsync(CallerOf(http), familyId, ct));
        me.MapPost("/push-subscriptions", (PushSubscriptionRequest body, HttpContext http, AccountCommandHandlers h, CancellationToken ct) =>
            h.AddPushSubscriptionAsync(CallerOf(http), SessionOf(http), body, http.Request.Headers.UserAgent.ToString(), ct));
        me.MapDelete("/push-subscriptions/{id:guid}", (Guid id, HttpContext http, AccountCommandHandlers h, CancellationToken ct) => h.RemovePushSubscriptionAsync(CallerOf(http), id, ct));

        var team = root.MapGroup("").RequireAuthorization();
        team.MapGet("/users", (string? cursor, int? limit, HttpContext http, TeamQueryHandlers h, CancellationToken ct) => h.ListAsync(CallerOf(http), cursor, limit, ct));
        team.MapGet("/users/{id:guid}", (Guid id, HttpContext http, TeamQueryHandlers h, CancellationToken ct) => h.GetAsync(CallerOf(http), id, ct));
        team.MapGet("/roles", (HttpContext http, TeamQueryHandlers h) => h.Roles(CallerOf(http)));
        team.MapPost("/invitations", (InviteRequest body, HttpContext http, TeamCommandHandlers h, CancellationToken ct) => h.InviteAsync(CallerOf(http), body, ct));
        team.MapPost("/invitations/{userId:guid}/resend", (Guid userId, HttpContext http, TeamCommandHandlers h, CancellationToken ct) => h.ResendInvitationAsync(CallerOf(http), userId, ct));
        team.MapPut("/users/{id:guid}/roles", (Guid id, SetRolesRequest body, HttpContext http, TeamCommandHandlers h, CancellationToken ct) => h.SetRolesAsync(CallerOf(http), id, body, ct));
        team.MapPost("/users/{id:guid}/deactivate", (Guid id, HttpContext http, TeamCommandHandlers h, CancellationToken ct) => h.DeactivateAsync(CallerOf(http), id, ct));
        team.MapPost("/users/{id:guid}/reactivate", (Guid id, HttpContext http, TeamCommandHandlers h, CancellationToken ct) => h.ReactivateAsync(CallerOf(http), id, ct));
        team.MapPost("/users/{id:guid}/reset-two-factor", (Guid id, HttpContext http, TeamCommandHandlers h, CancellationToken ct) => h.ResetTwoFactorAsync(CallerOf(http), id, ct));
    }

    private static ClientInfo Client(HttpContext http)
    {
        var agent = http.Request.Headers.UserAgent.ToString();
        return new ClientInfo(agent.Length > 300 ? agent[..300] : agent, RequestOrigin.ClientIp);
    }

    /// <summary>RequireAuthorization guarantees a caller on these routes.</summary>
    private static Caller CallerOf(HttpContext http) => Caller.From(http.User) ?? throw new InvalidOperationException("No signed-in caller on an authorized route.");

    private static Guid? SessionOf(HttpContext http) => Guid.TryParse(http.User.FindFirst(Caller.ClaimTypes.Session)?.Value, out var id) ? id : null;
}
