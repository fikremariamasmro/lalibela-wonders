using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;
using static LalibelaWonders.IntegrationTests.IdentityClient;

namespace LalibelaWonders.IntegrationTests.Identity;

/// <summary>docs/modules/identity/domain-model.md: two-factor is off locally, optional on test (authenticator or
/// emailed code), required in production. The shared fixture runs as production would (required).</summary>
[Collection(ApiCollection.Name)]
public sealed class TwoFactorPolicyTests(ApiFixture api)
{
    private readonly IdentityClient identity = new(api);

    private HttpClient Host(string policy) => api.Factory.WithWebHostBuilder(b =>
    {
        b.UseSetting("Identity:TwoFactor", policy);
        b.UseSetting("Identity:EmailCodes", "true");
    }).CreateClient();

    private static async Task<(HttpStatusCode Status, JsonElement Body)> Post(HttpClient http, string path, object body, string? token = null)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, path) { Content = JsonContent.Create(body) };
        if (token is not null) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var response = await http.SendAsync(request);
        var text = await response.Content.ReadAsStringAsync();
        return (response.StatusCode, text.Length > 0 ? JsonDocument.Parse(text).RootElement.Clone() : default);
    }

    private async Task<string> EmailedCodeAsync(string email) => (await identity.LatestFieldsAsync("identity.sign_in_code", email))!["code"];

    [Fact]
    public async Task On_test_a_user_signs_in_with_a_password_until_they_turn_on_an_emailed_code()
    {
        var http = Host("optional");
        var admin = await identity.AdminAsync();
        var email = $"optional-{Guid.NewGuid():N}@test.example";
        var (invited, _) = await identity.PostAsync("/api/v1/identity/invitations", new { email, fullName = "Test Staff", roles = new[] { "Editor" } }, admin.AccessToken);
        Assert.Equal(HttpStatusCode.Created, invited.StatusCode);

        // Accepting the invitation signs in at once: nothing to set up.
        var (_, accepted) = await Post(http, "/api/v1/identity/invitations/accept", new { token = await identity.LinkTokenAsync("identity.invitation", email), password = StaffPassword });
        Assert.Equal("done", Data(accepted).GetProperty("step").GetString());
        var (_, signedIn) = await Post(http, "/api/v1/identity/sign-in", new { email, password = StaffPassword });
        Assert.Equal("done", Data(signedIn).GetProperty("step").GetString());
        var token = Data(signedIn).GetProperty("signedIn").GetProperty("tokens").GetProperty("accessToken").GetString()!;

        // Turn on the emailed code from My account.
        var (_, started) = await Post(http, "/api/v1/identity/me/two-factor", new { method = "email" }, token);
        Assert.Equal("email", Data(started).GetProperty("method").GetString());
        var enrollment = Data(started).GetProperty("enrollment").GetString();
        Assert.Equal(HttpStatusCode.Unauthorized, (await Post(http, "/api/v1/identity/me/two-factor/confirm", new { enrollment, code = "000000" }, token)).Status);
        var (confirmed, codes) = await Post(http, "/api/v1/identity/me/two-factor/confirm", new { enrollment, code = await EmailedCodeAsync(email) }, token);
        Assert.Equal(HttpStatusCode.OK, confirmed);
        Assert.Equal(10, Data(codes).GetProperty("recoveryCodes").GetArrayLength());

        // Now every sign-in emails a code and asks for it; a code works once.
        var (_, second) = await Post(http, "/api/v1/identity/sign-in", new { email, password = StaffPassword });
        Assert.Equal(("two-factor", "email"), (Data(second).GetProperty("step").GetString(), Data(second).GetProperty("method").GetString()));
        var challenge = Data(second).GetProperty("challenge").GetString();
        var code = await EmailedCodeAsync(email);
        Assert.Contains("less than a minute", (await Post(http, "/api/v1/identity/sign-in/two-factor/resend", new { challenge })).Body.GetProperty("message").GetString());
        var (ok, tokens) = await Post(http, "/api/v1/identity/sign-in/two-factor", new { challenge, code });
        Assert.Equal(HttpStatusCode.OK, ok);
        Assert.Equal(HttpStatusCode.Unauthorized, (await Post(http, "/api/v1/identity/sign-in/two-factor", new { challenge, code })).Status); // used up
        token = Data(tokens).GetProperty("tokens").GetProperty("accessToken").GetString()!;

        // And it can be turned off again with the password.
        Assert.Equal(HttpStatusCode.BadRequest, (await Post(http, "/api/v1/identity/me/two-factor/disable", new { password = "wrong password" }, token)).Status);
        Assert.Equal(HttpStatusCode.OK, (await Post(http, "/api/v1/identity/me/two-factor/disable", new { password = StaffPassword }, token)).Status);
        Assert.Equal("done", Data((await Post(http, "/api/v1/identity/sign-in", new { email, password = StaffPassword })).Body).GetProperty("step").GetString());
    }

    [Fact]
    public async Task Locally_nobody_is_asked_for_a_second_factor()
    {
        var staff = await identity.CreateStaffAsync("Editor"); // has the authenticator
        var (_, signedIn) = await Post(Host("off"), "/api/v1/identity/sign-in", new { email = staff.Email, password = StaffPassword });
        Assert.Equal("done", Data(signedIn).GetProperty("step").GetString());
    }

    [Fact]
    public async Task In_production_two_factor_is_required_and_only_by_authenticator()
    {
        var staff = await identity.CreateStaffAsync("Editor");
        var (_, me) = await identity.SendAsync(HttpMethod.Get, "/api/v1/identity/me", staff.AccessToken);
        Assert.Equal("required", Data(me).GetProperty("twoFactorPolicy").GetString());
        Assert.Equal(["authenticator"], Data(me).GetProperty("twoFactorMethods").EnumerateArray().Select(m => m.GetString()));
        Assert.Equal("authenticator", Data(me).GetProperty("twoFactorMethod").GetString());
        var (refused, _) = await identity.PostAsync("/api/v1/identity/me/two-factor/disable", new { password = StaffPassword }, staff.AccessToken);
        Assert.Equal(HttpStatusCode.Forbidden, refused.StatusCode);
    }
}
