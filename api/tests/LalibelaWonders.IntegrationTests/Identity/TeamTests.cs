using System.Net;
using LalibelaWonders.Modules.Identity;
using Xunit;
using static LalibelaWonders.IntegrationTests.IdentityClient;

namespace LalibelaWonders.IntegrationTests.Identity;

[Collection(ApiCollection.Name)]
public sealed class TeamTests(ApiFixture api)
{
    private readonly IdentityClient identity = new(api);

    [Fact]
    public async Task Staff_without_the_permission_get_403_on_every_team_route()
    {
        var editor = await identity.CreateStaffAsync("Editor");
        var id = Guid.NewGuid();
        var calls = new (HttpMethod Method, string Path, object? Body)[]
        {
            (HttpMethod.Get, "/api/v1/identity/users", null),
            (HttpMethod.Get, $"/api/v1/identity/users/{id}", null),
            (HttpMethod.Get, "/api/v1/identity/roles", null),
            (HttpMethod.Post, "/api/v1/identity/invitations", new { email = "x@test.example", fullName = "X", roles = new[] { "Editor" } }),
            (HttpMethod.Post, $"/api/v1/identity/invitations/{id}/resend", new { }),
            (HttpMethod.Put, $"/api/v1/identity/users/{id}/roles", new { roles = new[] { "Admin" } }),
            (HttpMethod.Post, $"/api/v1/identity/users/{id}/deactivate", new { }),
            (HttpMethod.Post, $"/api/v1/identity/users/{id}/reactivate", new { }),
            (HttpMethod.Post, $"/api/v1/identity/users/{id}/reset-two-factor", new { }),
        };
        foreach (var (method, path, body) in calls)
        {
            var (response, envelope) = await identity.SendAsync(method, path, editor.AccessToken, body);
            Assert.True(response.StatusCode == HttpStatusCode.Forbidden, $"{method} {path} answered {response.StatusCode}");
            Assert.Equal("not_permitted", envelope.GetProperty("code").GetString());
        }
    }

    [Fact]
    public async Task An_admin_sees_the_team_and_the_roles_with_their_permissions()
    {
        var admin = await identity.AdminAsync();
        var editor = await identity.CreateStaffAsync("Editor");

        var (_, list) = await identity.SendAsync(HttpMethod.Get, "/api/v1/identity/users?limit=100", admin.AccessToken);
        var row = Data(list).GetProperty("items").EnumerateArray().Single(u => u.GetProperty("id").GetString() == editor.Id.ToString());
        Assert.Equal("active", row.GetProperty("status").GetString());
        Assert.True(row.GetProperty("twoFactorEnabled").GetBoolean());

        var (_, roles) = await identity.SendAsync(HttpMethod.Get, "/api/v1/identity/roles", admin.AccessToken);
        var adminRole = Data(roles).EnumerateArray().Single(r => r.GetProperty("code").GetString() == "Admin");
        Assert.Contains(IdentityPermissionCodes.UserManage, adminRole.GetProperty("permissions").EnumerateArray().Select(p => p.GetString()));
    }

    [Fact]
    public async Task An_invitation_is_validated_unique_and_single_use()
    {
        var admin = await identity.AdminAsync();
        var (invalid, body) = await identity.PostAsync("/api/v1/identity/invitations", new { email = "not-an-email", fullName = "", roles = new[] { "Wizard" } }, admin.AccessToken);
        Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
        var errors = body.GetProperty("errors");
        Assert.True(errors.TryGetProperty("email", out _) && errors.TryGetProperty("fullName", out _) && errors.TryGetProperty("roles", out _));

        var staff = await identity.CreateStaffAsync("Editor");
        var (duplicate, _) = await identity.PostAsync("/api/v1/identity/invitations", new { email = staff.Email.ToUpperInvariant(), fullName = "Again", roles = new[] { "Editor" } }, admin.AccessToken);
        Assert.Equal(HttpStatusCode.Conflict, duplicate.StatusCode);

        var token = await identity.LinkTokenAsync(IdentityNotifications.Invitation, staff.Email);
        var (reused, _) = await identity.PostAsync("/api/v1/identity/invitations/accept", new { token, password = StaffPassword });
        Assert.Equal(HttpStatusCode.BadRequest, reused.StatusCode);
    }

    [Fact]
    public async Task Nobody_can_lock_themselves_out_and_the_last_admin_stays()
    {
        var admin = await identity.AdminAsync();
        var (self, _) = await identity.PostAsync($"/api/v1/identity/users/{admin.Id}/deactivate", new { }, admin.AccessToken);
        Assert.Equal(HttpStatusCode.BadRequest, self.StatusCode);
        var (demote, _) = await identity.SendAsync(HttpMethod.Put, $"/api/v1/identity/users/{admin.Id}/roles", admin.AccessToken, new { roles = new[] { "Editor" } });
        Assert.Equal(HttpStatusCode.BadRequest, demote.StatusCode);
        var (resetOwn, _) = await identity.PostAsync($"/api/v1/identity/users/{admin.Id}/reset-two-factor", new { }, admin.AccessToken);
        Assert.Equal(HttpStatusCode.BadRequest, resetOwn.StatusCode);
    }

    [Fact]
    public async Task Deactivation_and_role_changes_sign_every_device_out()
    {
        var admin = await identity.AdminAsync();
        var staff = await identity.CreateStaffAsync("Editor");
        var (roles, _) = await identity.SendAsync(HttpMethod.Put, $"/api/v1/identity/users/{staff.Id}/roles", admin.AccessToken, new { roles = new[] { "Editor", "Guide" } });
        Assert.Equal(HttpStatusCode.OK, roles.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await identity.PostAsync("/api/v1/identity/refresh", new { refreshToken = staff.RefreshToken })).Response.StatusCode);

        var other = await identity.CreateStaffAsync("Editor");
        await identity.PostAsync($"/api/v1/identity/users/{other.Id}/deactivate", new { }, admin.AccessToken);
        Assert.Equal(HttpStatusCode.Unauthorized, (await identity.PostAsync("/api/v1/identity/refresh", new { refreshToken = other.RefreshToken })).Response.StatusCode);
    }

    [Fact]
    public async Task A_two_factor_reset_makes_the_user_enroll_again()
    {
        var admin = await identity.AdminAsync();
        var staff = await identity.CreateStaffAsync("Editor");
        var (reset, _) = await identity.PostAsync($"/api/v1/identity/users/{staff.Id}/reset-two-factor", new { }, admin.AccessToken);
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);

        var (_, step) = await identity.PostAsync("/api/v1/identity/sign-in", new { email = staff.Email, password = StaffPassword });
        Assert.Equal("enroll", Data(step).GetProperty("step").GetString());
    }
}
