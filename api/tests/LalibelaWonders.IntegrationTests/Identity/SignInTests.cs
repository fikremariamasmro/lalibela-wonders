using System.Net;
using LalibelaWonders.Modules.Identity;
using Microsoft.EntityFrameworkCore;
using Xunit;
using static LalibelaWonders.IntegrationTests.IdentityClient;

namespace LalibelaWonders.IntegrationTests.Identity;

/// <summary>docs/modules/identity/workflows.md acceptance criteria for signing in.</summary>
[Collection(ApiCollection.Name)]
public sealed class SignInTests(ApiFixture api)
{
    private readonly IdentityClient identity = new(api);

    [Fact]
    public async Task The_bootstrap_admin_must_enroll_two_factor_and_then_holds_every_permission()
    {
        var admin = await identity.AdminAsync();
        Assert.Equal(10, admin.RecoveryCodes.Count);

        var (response, body) = await identity.SendAsync(HttpMethod.Get, "/api/v1/identity/me", admin.AccessToken);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var me = Data(body);
        Assert.Contains("Admin", me.GetProperty("roles").EnumerateArray().Select(r => r.GetString()));
        Assert.Contains(IdentityPermissionCodes.UserManage, me.GetProperty("permissions").EnumerateArray().Select(r => r.GetString()));
        Assert.True(me.GetProperty("twoFactorEnabled").GetBoolean());
    }

    [Fact]
    public async Task A_correct_password_alone_never_issues_tokens()
    {
        var staff = await identity.CreateStaffAsync("Editor");
        var (response, body) = await identity.PostAsync("/api/v1/identity/sign-in", new { email = staff.Email, password = StaffPassword });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("two-factor", Data(body).GetProperty("step").GetString());
        Assert.False(Data(body).TryGetProperty("tokens", out _));
    }

    [Fact]
    public async Task Unknown_email_wrong_password_and_deactivated_account_get_the_same_answer()
    {
        var admin = await identity.AdminAsync();
        var deactivated = await identity.CreateStaffAsync("Editor");
        await identity.PostAsync($"/api/v1/identity/users/{deactivated.Id}/deactivate", new { }, admin.AccessToken);
        var other = await identity.CreateStaffAsync("Editor");

        var answers = new[]
        {
            await identity.PostAsync("/api/v1/identity/sign-in", new { email = "nobody@test.example", password = StaffPassword }),
            await identity.PostAsync("/api/v1/identity/sign-in", new { email = other.Email, password = "Wrong password 12345" }),
            await identity.PostAsync("/api/v1/identity/sign-in", new { email = deactivated.Email, password = StaffPassword }),
        };
        Assert.All(answers, a => Assert.Equal(HttpStatusCode.Unauthorized, a.Response.StatusCode));
        Assert.Single(answers.Select(a => (a.Body.GetProperty("message").GetString(), a.Body.GetProperty("code").GetString())).Distinct());
    }

    [Fact]
    public async Task The_fifth_failure_locks_the_account_even_against_the_right_password()
    {
        var staff = await identity.CreateStaffAsync("Editor");
        for (var i = 0; i < 5; i++) await identity.PostAsync("/api/v1/identity/sign-in", new { email = staff.Email, password = $"Wrong password {i:00000}" });

        var (locked, body) = await identity.PostAsync("/api/v1/identity/sign-in", new { email = staff.Email, password = StaffPassword });
        Assert.Equal(HttpStatusCode.Unauthorized, locked.StatusCode);
        Assert.Equal("invalid_credentials", body.GetProperty("code").GetString());
        Assert.NotNull(await identity.LatestFieldsAsync(IdentityNotifications.AccountLocked, staff.Email));
    }

    [Fact]
    public async Task A_two_factor_code_works_once()
    {
        var staff = await identity.CreateStaffAsync("Editor");
        var code = NextCode(staff.Secret, ahead: 1);

        async Task<HttpStatusCode> SignInWith(string totp)
        {
            var (_, step) = await identity.PostAsync("/api/v1/identity/sign-in", new { email = staff.Email, password = StaffPassword });
            var (response, _) = await identity.PostAsync("/api/v1/identity/sign-in/two-factor", new { challenge = Data(step).GetProperty("challenge").GetString(), code = totp });
            return response.StatusCode;
        }

        Assert.Equal(HttpStatusCode.OK, await SignInWith(code));
        Assert.Equal(HttpStatusCode.Unauthorized, await SignInWith(code));
    }

    [Fact]
    public async Task A_recovery_code_signs_in_once()
    {
        var staff = await identity.CreateStaffAsync("Editor");

        async Task<(HttpStatusCode, int)> SignInWith(string recoveryCode)
        {
            var (_, step) = await identity.PostAsync("/api/v1/identity/sign-in", new { email = staff.Email, password = StaffPassword });
            var (response, body) = await identity.PostAsync("/api/v1/identity/sign-in/two-factor", new { challenge = Data(step).GetProperty("challenge").GetString(), recoveryCode });
            return (response.StatusCode, response.IsSuccessStatusCode ? Data(body).GetProperty("recoveryCodesRemaining").GetInt32() : -1);
        }

        Assert.Equal((HttpStatusCode.OK, 9), await SignInWith(staff.RecoveryCodes[0].ToLowerInvariant()));
        Assert.Equal(HttpStatusCode.Unauthorized, (await SignInWith(staff.RecoveryCodes[0])).Item1);
    }

    [Fact]
    public async Task A_tampered_or_wrong_purpose_challenge_is_refused()
    {
        var staff = await identity.CreateStaffAsync("Editor");
        var (_, step) = await identity.PostAsync("/api/v1/identity/sign-in", new { email = staff.Email, password = StaffPassword });
        var challenge = Data(step).GetProperty("challenge").GetString()!;

        var (tampered, _) = await identity.PostAsync("/api/v1/identity/sign-in/two-factor", new { challenge = challenge[..^4] + "AAAA", code = NextCode(staff.Secret, 1) });
        var (wrongPurpose, _) = await identity.PostAsync("/api/v1/identity/two-factor/enroll", new { challenge });
        Assert.Equal(HttpStatusCode.Unauthorized, tampered.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, wrongPurpose.StatusCode);
    }

    [Fact]
    public async Task Signing_in_is_audited_without_secrets()
    {
        var staff = await identity.CreateStaffAsync("Editor");
        await using var db = api.NewDbContext();
        var rows = await db.AuditLogs.Where(a => a.EntityId == staff.Id.ToString()).ToListAsync();
        Assert.Contains(rows, r => r.Action == IdentityAuditActions.UserInvited);
        Assert.Contains(rows, r => r.Action == IdentityAuditActions.InvitationAccepted);
        Assert.Contains(rows, r => r.Action == IdentityAuditActions.TwoFactorEnrolled);
        Assert.Contains(rows, r => r.Action == IdentityAuditActions.SignInSucceeded);
        Assert.DoesNotContain(rows, r => (r.Details ?? "").Contains(StaffPassword) || (r.Details ?? "").Contains(staff.Secret));
    }
}
