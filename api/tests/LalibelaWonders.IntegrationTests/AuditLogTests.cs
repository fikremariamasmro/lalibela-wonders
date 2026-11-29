using LalibelaWonders.Shared.Audit;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Xunit;

namespace LalibelaWonders.IntegrationTests;

/// <summary>ADR 0012: audit history is append-only in the database itself.</summary>
[Collection(ApiCollection.Name)]
public sealed class AuditLogTests(ApiFixture api)
{
    [Fact]
    public async Task Audit_rows_can_be_added_but_never_changed_or_removed()
    {
        await using var db = api.NewDbContext();
        var entry = AuditEntries.Create(null, "test.audit.added", "test", "1", """{"field":"value"}""");
        db.AuditLogs.Add(entry);
        await db.SaveChangesAsync();

        var update = await Assert.ThrowsAsync<PostgresException>(() =>
            db.Database.ExecuteSqlRawAsync("UPDATE audit.audit_log SET action = 'rewritten' WHERE id = {0}", entry.Id));
        Assert.Contains("append-only", update.MessageText);

        var delete = await Assert.ThrowsAsync<PostgresException>(() =>
            db.Database.ExecuteSqlRawAsync("DELETE FROM audit.audit_log WHERE id = {0}", entry.Id));
        Assert.Contains("append-only", delete.MessageText);

        await using var fresh = api.NewDbContext();
        Assert.Equal("test.audit.added", (await fresh.AuditLogs.SingleAsync(a => a.Id == entry.Id)).Action);
    }
}
