using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using LalibelaWonders.Modules.Identity.Infrastructure;
using LalibelaWonders.Shared.Notifications;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace LalibelaWonders.IntegrationTests;

/// <summary>Drives Identity over HTTP the way the admin app's server does, and reads the
/// notification requests it stages (invitation and reset links) from the outbox.</summary>
public sealed class IdentityClient(ApiFixture api)
{
    public const string BootstrapEmail = "bootstrap-admin@test.example";
    public const string BootstrapPassword = "Bootstrap-Admin-Pass-42";
    public const string StaffPassword = "Seven rock churches 2027";

    public sealed record Staff(Guid Id, string Email, string Secret, string AccessToken, string RefreshToken, IReadOnlyList<string> RecoveryCodes);

    private static readonly SemaphoreSlim AdminGate = new(1, 1);
    private static Staff? admin;

    public HttpClient Http { get; } = api.Factory.CreateClient();

    public static JsonElement Data(JsonElement body) => body.GetProperty("data");

    public async Task<(HttpResponseMessage Response, JsonElement Body)> PostAsync(string path, object body, string? accessToken = null)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, path) { Content = JsonContent.Create(body) };
        request.Headers.UserAgent.ParseAdd("IntegrationTests/1.0");
        if (accessToken is not null) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        var response = await Http.SendAsync(request);
        var text = await response.Content.ReadAsStringAsync();
        return (response, text.Length > 0 ? JsonDocument.Parse(text).RootElement.Clone() : default);
    }

    public async Task<(HttpResponseMessage Response, JsonElement Body)> SendAsync(HttpMethod method, string path, string accessToken, object? body = null)
    {
        using var request = new HttpRequestMessage(method, path);
        if (body is not null) request.Content = JsonContent.Create(body);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        var response = await Http.SendAsync(request);
        var text = await response.Content.ReadAsStringAsync();
        return (response, text.Length > 0 ? JsonDocument.Parse(text).RootElement.Clone() : default);
    }

    /// <summary>The next TOTP code the server will accept: a step it hasn't seen yet.</summary>
    public static string NextCode(string secret, int ahead = 0) =>
        Totp.Code(Base32.Decode(secret), Totp.StepAt(DateTimeOffset.UtcNow) + ahead);

    /// <summary>The bootstrap admin, enrolled once per test run.</summary>
    public async Task<Staff> AdminAsync()
    {
        await AdminGate.WaitAsync();
        try
        {
            return admin ??= await EnrollAfterPasswordAsync(BootstrapEmail, BootstrapPassword);
        }
        finally
        {
            AdminGate.Release();
        }
    }

    /// <summary>Invites a staff member as the admin, accepts the invitation and enrolls two-factor.</summary>
    public async Task<Staff> CreateStaffAsync(params string[] roles)
    {
        var owner = await AdminAsync();
        var email = $"staff-{Guid.NewGuid():N}@test.example";
        var (invited, _) = await PostAsync("/api/v1/identity/invitations", new { email, fullName = "Test Staff", roles }, owner.AccessToken);
        Assert.Equal(System.Net.HttpStatusCode.Created, invited.StatusCode);
        var token = await LinkTokenAsync("identity.invitation", email);

        var (_, accepted) = await PostAsync("/api/v1/identity/invitations/accept", new { token, password = StaffPassword });
        Assert.Equal("enroll", Data(accepted).GetProperty("step").GetString());
        return await EnrollAsync(email, Data(accepted).GetProperty("challenge").GetString()!);
    }

    public async Task<Staff> EnrollAfterPasswordAsync(string email, string password)
    {
        var (_, signedIn) = await PostAsync("/api/v1/identity/sign-in", new { email, password });
        Assert.Equal("enroll", Data(signedIn).GetProperty("step").GetString());
        return await EnrollAsync(email, Data(signedIn).GetProperty("challenge").GetString()!);
    }

    private async Task<Staff> EnrollAsync(string email, string challenge)
    {
        var (_, enroll) = await PostAsync("/api/v1/identity/two-factor/enroll", new { challenge });
        var secret = Data(enroll).GetProperty("secret").GetString()!;
        var (confirmed, body) = await PostAsync("/api/v1/identity/two-factor/enroll/confirm",
            new { enrollment = Data(enroll).GetProperty("enrollment").GetString(), code = NextCode(secret) });
        Assert.True(confirmed.IsSuccessStatusCode, body.ToString());
        var data = Data(body);
        var tokens = data.GetProperty("tokens");
        var me = await SendAsync(HttpMethod.Get, "/api/v1/identity/me", tokens.GetProperty("accessToken").GetString()!);
        return new Staff(Guid.Parse(Data(me.Body).GetProperty("id").GetString()!), email, secret,
            tokens.GetProperty("accessToken").GetString()!, tokens.GetProperty("refreshToken").GetString()!,
            data.GetProperty("recoveryCodes").EnumerateArray().Select(c => c.GetString()!).ToList());
    }

    /// <summary>The token in the latest staged link email of <paramref name="eventCode"/> to <paramref name="email"/>.</summary>
    public async Task<string> LinkTokenAsync(string eventCode, string email)
    {
        var fields = await LatestFieldsAsync(eventCode, email) ?? throw new InvalidOperationException($"No {eventCode} for {email}.");
        var link = new Uri(fields["link"]);
        return Uri.UnescapeDataString(System.Web.HttpUtility.ParseQueryString(link.Query)["token"]!);
    }

    public async Task<IReadOnlyDictionary<string, string>?> LatestFieldsAsync(string eventCode, string email)
    {
        await using var db = api.NewDbContext();
        var protection = api.Factory.Services.GetRequiredService<IDataProtectionProvider>();
        var messages = await db.OutboxMessages.Where(m => m.Type == NotificationRequests.OutboxType).OrderByDescending(m => m.CreatedAtUtc).ToListAsync();
        foreach (var message in messages)
        {
            var request = NotificationRequests.Read(message.Payload);
            if (request.Event == eventCode && string.Equals(request.Recipient.Email, email, StringComparison.OrdinalIgnoreCase))
                return NotificationRequests.Fields(protection, request);
        }
        return null;
    }
}
