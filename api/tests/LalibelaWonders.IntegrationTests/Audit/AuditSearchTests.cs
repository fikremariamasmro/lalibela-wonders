using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using LalibelaWonders.Shared.Audit;
using Microsoft.EntityFrameworkCore;
using Xunit;
using static LalibelaWonders.IntegrationTests.IdentityClient;

namespace LalibelaWonders.IntegrationTests.Audit;

[Collection(ApiCollection.Name)]
public sealed class AuditSearchTests(ApiFixture api)
{
    private readonly IdentityClient identity = new(api);

    private async Task<JsonElement> SearchAsync(string token, string query)
    {
        var (response, body) = await identity.SendAsync(HttpMethod.Get, $"/api/v1/audit/entries?{query}", token);
        Assert.True(response.StatusCode == HttpStatusCode.OK, $"{query}: {response.StatusCode} {body}");
        return Data(body);
    }

    private static List<JsonElement> Items(JsonElement page) => [.. page.GetProperty("items").EnumerateArray()];

    /// <summary>Rows written straight to the table, under one fresh record id, with a code no module declares.</summary>
    private async Task<string> SeedAsync(int count, string? entityId = null, Guid? actor = null)
    {
        entityId ??= Guid.NewGuid().ToString();
        await using var db = api.NewDbContext();
        for (var i = 0; i < count; i++) db.AuditLogs.Add(AuditEntries.Create(actor, "test.audit.seeded", "test_record", entityId, $$"""{"n":{{i}}}"""));
        await db.SaveChangesAsync();
        return entityId;
    }

    [Fact]
    public async Task Staff_without_the_permissions_get_403()
    {
        var editor = await identity.CreateStaffAsync("Editor");
        foreach (var (method, path) in new[] { (HttpMethod.Get, "/api/v1/audit/entries"), (HttpMethod.Get, "/api/v1/audit/actions"), (HttpMethod.Post, "/api/v1/audit/exports") })
        {
            var (response, envelope) = await identity.SendAsync(method, path, editor.AccessToken, method == HttpMethod.Post ? new { } : null);
            Assert.True(response.StatusCode == HttpStatusCode.Forbidden, $"{method} {path} answered {response.StatusCode}");
            Assert.Equal("not_permitted", envelope.GetProperty("code").GetString());
        }
        var (anonymous, _) = await identity.PostAsync("/api/v1/audit/exports", new { });
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);
    }

    [Fact]
    public async Task A_staff_members_history_says_who_did_what_in_words()
    {
        var admin = await identity.AdminAsync();
        var staff = await identity.CreateStaffAsync("Guide");

        var history = Items(await SearchAsync(admin.AccessToken, $"entityType=user&entityId={staff.Id}"));
        var invited = history.Single(e => e.GetProperty("action").GetString() == "identity.user.invited");
        Assert.Equal("Invited a staff member", invited.GetProperty("description").GetString());
        Assert.Equal("success", invited.GetProperty("outcome").GetString());
        Assert.Equal("identity", invited.GetProperty("module").GetString());
        Assert.Equal(BootstrapEmail, invited.GetProperty("actor").GetProperty("email").GetString());
        Assert.Equal("Bootstrap Admin", invited.GetProperty("actor").GetProperty("name").GetString());
        Assert.Equal("Guide", invited.GetProperty("details").GetProperty("roles")[0].GetString());
        Assert.Contains(history, e => e.GetProperty("action").GetString() == "identity.2fa.enrolled");

        // Newest first: the invitation came before everything the new member did.
        var times = history.Select(e => e.GetProperty("createdAtUtc").GetDateTimeOffset()).ToList();
        Assert.Equal(times.OrderByDescending(t => t), times);

        Assert.Contains(Items(await SearchAsync(admin.AccessToken, $"entityId={staff.Id}&action=identity.user.")), e => e.GetProperty("action").GetString() == "identity.user.invited");
        Assert.DoesNotContain(Items(await SearchAsync(admin.AccessToken, $"entityId={staff.Id}&outcome=critical")), e => e.GetProperty("action").GetString() == "identity.user.invited");
        Assert.All(Items(await SearchAsync(admin.AccessToken, $"entityId={staff.Id}&actor={admin.Id}")), e => Assert.Equal(admin.Id, e.GetProperty("actor").GetProperty("id").GetGuid()));
    }

    [Fact]
    public async Task Everything_one_request_changed_is_found_by_its_correlation_id()
    {
        var admin = await identity.AdminAsync();
        var correlation = Guid.NewGuid().ToString("N");
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/identity/invitations")
        {
            Content = JsonContent.Create(new { email = $"corr-{correlation}@test.example", fullName = "Correlated", roles = new[] { "Editor" } }),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", admin.AccessToken);
        request.Headers.Add("X-Correlation-Id", correlation);
        Assert.Equal(HttpStatusCode.Created, (await identity.Http.SendAsync(request)).StatusCode);

        var rows = Items(await SearchAsync(admin.AccessToken, $"correlationId={correlation}"));
        var row = Assert.Single(rows);
        Assert.Equal("identity.user.invited", row.GetProperty("action").GetString());
        Assert.Equal(correlation, row.GetProperty("correlationId").GetString());
    }

    [Fact]
    public async Task The_cursor_pages_without_gaps_or_repeats_and_undeclared_codes_read_as_changes()
    {
        var admin = await identity.AdminAsync();
        var record = await SeedAsync(5);
        var seen = new List<Guid>();
        string? cursor = null;
        var pages = 0;
        do
        {
            var page = await SearchAsync(admin.AccessToken, $"entityId={record}&limit=2{(cursor is null ? "" : $"&cursor={cursor}")}");
            seen.AddRange(Items(page).Select(e => e.GetProperty("id").GetGuid()));
            cursor = page.GetProperty("nextCursor").GetString();
            pages++;
        } while (cursor is not null);

        Assert.Equal(3, pages);
        Assert.Equal(5, seen.Distinct().Count());
        Assert.Equal(seen.OrderByDescending(id => id).ToList(), seen);

        var change = Items(await SearchAsync(admin.AccessToken, $"entityId={record}&outcome=change"));
        Assert.Equal(5, change.Count);
        Assert.All(change, e => Assert.Equal("test.audit.seeded", e.GetProperty("description").GetString()));
        Assert.Empty(Items(await SearchAsync(admin.AccessToken, $"entityId={record}&outcome=success")));
        Assert.Equal(5, Items(await SearchAsync(admin.AccessToken, $"entityId={record}&actor=system")).Count);
        Assert.All(change, e => Assert.Equal(JsonValueKind.Null, e.GetProperty("actor").ValueKind));
    }

    [Fact]
    public async Task Filters_that_cannot_run_answer_400()
    {
        var admin = await identity.AdminAsync();
        foreach (var query in new[] { "outcome=bogus", "actor=nobody", "from=2026-11-29T10:00:00Z&to=2026-11-28T10:00:00Z", "cursor=nope", $"entityId={new string('x', 101)}" })
        {
            var (response, _) = await identity.SendAsync(HttpMethod.Get, $"/api/v1/audit/entries?{query}", admin.AccessToken);
            Assert.True(response.StatusCode == HttpStatusCode.BadRequest, $"{query} answered {response.StatusCode}");
        }
    }

    [Fact]
    public async Task The_catalogue_lists_every_modules_actions()
    {
        var admin = await identity.AdminAsync();
        var (_, body) = await identity.SendAsync(HttpMethod.Get, "/api/v1/audit/actions", admin.AccessToken);
        var codes = Data(body).EnumerateArray().ToDictionary(a => a.GetProperty("code").GetString()!, a => a.GetProperty("outcome").GetString());
        Assert.Equal("critical", codes["identity.account.locked"]);
        Assert.Equal("change", codes["notifications.preferences.changed"]);
        Assert.Equal("change", codes["audit.log.exported"]);
    }

    [Fact]
    public async Task An_export_is_a_neutralised_csv_and_is_itself_audited()
    {
        var admin = await identity.AdminAsync();
        var record = await SeedAsync(2, entityId: "=HYPERLINK(\"http://evil.example\")" + Guid.NewGuid().ToString("N")[..8]);

        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/audit/exports") { Content = JsonContent.Create(new { entityId = record }) };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", admin.AccessToken);
        var response = await identity.Http.SendAsync(request);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("text/csv", response.Content.Headers.ContentType?.MediaType);
        Assert.StartsWith("lalibela-wonders-audit-", response.Content.Headers.ContentDisposition?.FileNameStar ?? response.Content.Headers.ContentDisposition?.FileName?.Trim('"'));

        var bytes = await response.Content.ReadAsByteArrayAsync();
        Assert.Equal(Encoding.UTF8.GetPreamble(), bytes[..3]);
        var lines = Encoding.UTF8.GetString(bytes[3..]).Split("\r\n", StringSplitOptions.RemoveEmptyEntries);
        Assert.StartsWith("\"Time (UTC)\",\"Who\"", lines[0]);
        Assert.Equal(3, lines.Length);
        Assert.All(lines[1..], line => Assert.Contains("\"'=HYPERLINK(", line));
        Assert.All(lines[1..], line => Assert.Contains("\"System\"", line));

        await using var db = api.NewDbContext();
        var exported = (await db.AuditLogs.Where(a => a.Action == "audit.log.exported" && a.ActorUserId == admin.Id).ToListAsync())
            .Where(a => a.Details!.Contains(record[^8..], StringComparison.Ordinal)).ToList();
        var row = Assert.Single(exported);
        Assert.Contains("\"rows\": 2", row.Details);
    }

    [Fact]
    public async Task Adding_and_removing_a_push_device_and_asking_for_a_reset_are_audited()
    {
        var staff = await identity.CreateStaffAsync("Guide");
        var (added, body) = await identity.PostAsync("/api/v1/identity/me/push-subscriptions",
            new { endpoint = $"https://fcm.googleapis.com/fcm/send/{Guid.NewGuid():N}", p256dh = "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth = "tBHItJI5svbpez7KI4CCXg" }, staff.AccessToken);
        Assert.True(added.IsSuccessStatusCode, body.ToString());
        var id = Data(body).GetProperty("id").GetGuid();
        var (removed, _) = await identity.SendAsync(HttpMethod.Delete, $"/api/v1/identity/me/push-subscriptions/{id}", staff.AccessToken);
        Assert.True(removed.IsSuccessStatusCode);
        await identity.PostAsync("/api/v1/identity/password-reset", new { email = staff.Email });

        await using var db = api.NewDbContext();
        var device = await db.AuditLogs.Where(a => a.EntityId == id.ToString()).Select(a => a.Action).ToListAsync();
        Assert.Equal(["identity.push_device.added", "identity.push_device.removed"], device.Order().ToList());
        Assert.True(await db.AuditLogs.AnyAsync(a => a.Action == "identity.password.reset_requested" && a.EntityId == staff.Id.ToString() && a.ActorUserId == null));
    }
}
