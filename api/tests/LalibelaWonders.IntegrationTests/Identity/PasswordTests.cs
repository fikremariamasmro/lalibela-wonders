using System.Net;
using LalibelaWonders.Modules.Identity;
using Xunit;
using static LalibelaWonders.IntegrationTests.IdentityClient;

namespace LalibelaWonders.IntegrationTests.Identity;

[Collection(ApiCollection.Name)]
public sealed class PasswordTests(ApiFixture api)
{
    private readonly IdentityClient identity = new(api);

    [Fact]
    public async Task A_reset_request_never_reveals_whether_an_account_exists()
    {
        var staff = await identity.CreateStaffAsync("Editor");
        var (known, knownBody) = await identity.PostAsync("/api/v1/identity/password-reset", new { email = staff.Email });
        var (unknown, unknownBody) = await identity.PostAsync("/api/v1/identity/password-reset", new { email = "nobody@test.example" });
        Assert.Equal(HttpStatusCode.Accepted, known.StatusCode);
        Assert.Equal(HttpStatusCode.Accepted, unknown.StatusCode);
        Assert.Equal(knownBody.GetProperty("message").GetString(), unknownBody.GetProperty("message").GetString());
        Assert.Null(await identity.LatestFieldsAsync(IdentityNotifications.PasswordReset, "nobody@test.example"));
    }

    [Fact]
    public async Task Resetting_the_password_signs_every_device_out_and_the_link_works_once()
    {
        var staff = await identity.CreateStaffAsync("Editor");
        await identity.PostAsync("/api/v1/identity/password-reset", new { email = staff.Email });
        var fields = await identity.LatestFieldsAsync(IdentityNotifications.PasswordReset, staff.Email);
        Assert.StartsWith("https://admin.test.example/en/reset-password?token=", fields!["link"]);
        var token = await identity.LinkTokenAsync(IdentityNotifications.PasswordReset, staff.Email);

        var (weak, _) = await identity.PostAsync("/api/v1/identity/password-reset/complete", new { token, newPassword = "short" });
        Assert.Equal(HttpStatusCode.BadRequest, weak.StatusCode);

        const string newPassword = "Lake Tana monasteries 88";
        var (done, _) = await identity.PostAsync("/api/v1/identity/password-reset/complete", new { token, newPassword });
        Assert.Equal(HttpStatusCode.OK, done.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await identity.PostAsync("/api/v1/identity/refresh", new { refreshToken = staff.RefreshToken })).Response.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await identity.PostAsync("/api/v1/identity/password-reset/complete", new { token, newPassword = "Another long password 9" })).Response.StatusCode);

        var (old, _) = await identity.PostAsync("/api/v1/identity/sign-in", new { email = staff.Email, password = StaffPassword });
        Assert.Equal(HttpStatusCode.Unauthorized, old.StatusCode);
        var (fresh, step) = await identity.PostAsync("/api/v1/identity/sign-in", new { email = staff.Email, password = newPassword });
        Assert.Equal(HttpStatusCode.OK, fresh.StatusCode);
        Assert.Equal("two-factor", Data(step).GetProperty("step").GetString());
    }

    [Fact]
    public async Task Changing_the_password_needs_the_current_one_and_keeps_this_device()
    {
        var staff = await identity.CreateStaffAsync("Editor");
        var (wrong, _) = await identity.PostAsync("/api/v1/identity/me/password", new { currentPassword = "Not my password 123", newPassword = "Gondar castles at noon 4" }, staff.AccessToken);
        Assert.Equal(HttpStatusCode.BadRequest, wrong.StatusCode);

        var (changed, _) = await identity.PostAsync("/api/v1/identity/me/password", new { currentPassword = StaffPassword, newPassword = "Gondar castles at noon 4" }, staff.AccessToken);
        Assert.Equal(HttpStatusCode.OK, changed.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await identity.PostAsync("/api/v1/identity/refresh", new { refreshToken = staff.RefreshToken })).Response.StatusCode);
    }
}
