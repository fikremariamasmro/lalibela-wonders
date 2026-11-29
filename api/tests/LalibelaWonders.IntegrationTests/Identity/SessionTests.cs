using System.Net;
using Xunit;
using static LalibelaWonders.IntegrationTests.IdentityClient;

namespace LalibelaWonders.IntegrationTests.Identity;

[Collection(ApiCollection.Name)]
public sealed class SessionTests(ApiFixture api)
{
    private readonly IdentityClient identity = new(api);

    private Task<(HttpResponseMessage Response, System.Text.Json.JsonElement Body)> Refresh(string token) =>
        identity.PostAsync("/api/v1/identity/refresh", new { refreshToken = token });

    [Fact]
    public async Task Refreshing_rotates_and_a_parallel_reuse_is_answered_without_revoking()
    {
        var staff = await identity.CreateStaffAsync("Editor");

        var (first, body) = await Refresh(staff.RefreshToken);
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        var rotated = Data(body).GetProperty("refreshToken").GetString()!;
        Assert.NotEqual(staff.RefreshToken, rotated);

        var (parallel, parallelBody) = await Refresh(staff.RefreshToken);
        Assert.Equal(HttpStatusCode.Conflict, parallel.StatusCode);
        Assert.Equal("already_refreshed", parallelBody.GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.OK, (await Refresh(rotated)).Response.StatusCode);
    }

    [Fact]
    public async Task A_token_reused_after_the_grace_window_ends_the_whole_session()
    {
        var staff = await identity.CreateStaffAsync("Editor");
        var (_, body) = await Refresh(staff.RefreshToken);
        var rotated = Data(body).GetProperty("refreshToken").GetString()!;
        await using (var db = api.NewDbContext())
            await Microsoft.EntityFrameworkCore.RelationalDatabaseFacadeExtensions.ExecuteSqlRawAsync(db.Database,
                "UPDATE identity.refresh_tokens SET used_at_utc = used_at_utc - interval '5 minutes' WHERE user_id = {0} AND used_at_utc IS NOT NULL", staff.Id);

        var (reuse, reuseBody) = await Refresh(staff.RefreshToken);
        Assert.Equal(HttpStatusCode.Unauthorized, reuse.StatusCode);
        Assert.Equal("session_expired", reuseBody.GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.Unauthorized, (await Refresh(rotated)).Response.StatusCode);
        Assert.NotNull(await identity.LatestFieldsAsync(LalibelaWonders.Modules.Identity.IdentityNotifications.SessionRevokedReuse, staff.Email));
    }

    [Fact]
    public async Task Signing_out_ends_the_session()
    {
        var staff = await identity.CreateStaffAsync("Editor");
        await identity.PostAsync("/api/v1/identity/sign-out", new { refreshToken = staff.RefreshToken });
        Assert.Equal(HttpStatusCode.Unauthorized, (await Refresh(staff.RefreshToken)).Response.StatusCode);
    }

    [Fact]
    public async Task Sessions_list_marks_this_device_and_another_device_can_be_signed_out()
    {
        var staff = await identity.CreateStaffAsync("Editor");
        var (_, step) = await identity.PostAsync("/api/v1/identity/sign-in", new { email = staff.Email, password = StaffPassword });
        var (_, second) = await identity.PostAsync("/api/v1/identity/sign-in/two-factor", new { challenge = Data(step).GetProperty("challenge").GetString(), code = NextCode(staff.Secret, 1) });
        var secondRefresh = Data(second).GetProperty("tokens").GetProperty("refreshToken").GetString()!;

        var (_, list) = await identity.SendAsync(HttpMethod.Get, "/api/v1/identity/me/sessions", staff.AccessToken);
        var sessions = Data(list).EnumerateArray().ToList();
        Assert.Equal(2, sessions.Count);
        Assert.Single(sessions, s => s.GetProperty("current").GetBoolean());
        var other = sessions.Single(s => !s.GetProperty("current").GetBoolean()).GetProperty("familyId").GetString();

        var (revoked, _) = await identity.SendAsync(HttpMethod.Delete, $"/api/v1/identity/me/sessions/{other}", staff.AccessToken);
        Assert.Equal(HttpStatusCode.OK, revoked.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await Refresh(secondRefresh)).Response.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await Refresh(staff.RefreshToken)).Response.StatusCode);
    }

    [Fact]
    public async Task Without_a_token_account_routes_answer_401_in_the_envelope()
    {
        var response = await identity.Http.GetAsync("/api/v1/identity/me");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Contains("unauthenticated", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task A_token_signed_with_another_key_is_refused()
    {
        var staff = await identity.CreateStaffAsync("Editor");
        var parts = staff.AccessToken.Split('.');
        var forged = $"{parts[0]}.{parts[1]}.{new string('A', parts[2].Length)}";
        var (response, _) = await identity.SendAsync(HttpMethod.Get, "/api/v1/identity/me", forged);
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
