using System.Text;
using LalibelaWonders.Modules.Audit.Contracts;
using LalibelaWonders.Modules.Audit.Infrastructure;
using LalibelaWonders.Shared.Audit;
using Xunit;

namespace LalibelaWonders.UnitTests.Audit;

public sealed class CsvTests
{
    [Theory]
    [InlineData("=HYPERLINK(\"http://evil\")", "\"'=HYPERLINK(\"\"http://evil\"\")\"")]
    [InlineData("+1", "\"'+1\"")]
    [InlineData("-2", "\"'-2\"")]
    [InlineData("@SUM(A1)", "\"'@SUM(A1)\"")]
    [InlineData("\tx", "\"'\tx\"")]
    [InlineData("plain, with comma", "\"plain, with comma\"")]
    [InlineData("say \"hi\"", "\"say \"\"hi\"\"\"")]
    [InlineData(null, "\"\"")]
    public void Fields_are_quoted_and_formulas_neutralised(string? value, string expected) => Assert.Equal(expected, Csv.Field(value));

    [Fact]
    public void A_file_starts_with_the_utf8_byte_order_mark_and_uses_crlf()
    {
        var bytes = Csv.Write(["A", "B"], [["1", "Ä"]]);
        Assert.Equal(Encoding.UTF8.GetPreamble(), bytes[..3]);
        Assert.Equal("\"A\",\"B\"\r\n\"1\",\"Ä\"\r\n", Encoding.UTF8.GetString(bytes[3..]));
    }
}

public sealed class ActionCatalogTests
{
    private sealed class Fixed(params AuditActionDefinition[] actions) : IAuditActionCatalog
    {
        public IEnumerable<AuditActionDefinition> Actions => actions;
    }

    [Theory]
    [InlineData("identity.user")]
    [InlineData("Identity.user.invited")]
    [InlineData("identity.user.invited.twice")]
    [InlineData("identity.user-x.invited")]
    public void Malformed_codes_stop_the_catalogue(string code) =>
        Assert.Throws<InvalidOperationException>(() => new ActionCatalog([new Fixed(new AuditActionDefinition(code, "x", AuditOutcome.Change))]));

    [Fact]
    public void A_code_declared_twice_stops_the_catalogue() =>
        Assert.Throws<InvalidOperationException>(() => new ActionCatalog([
            new Fixed(new AuditActionDefinition("a.b.c", "one", AuditOutcome.Change)), new Fixed(new AuditActionDefinition("a.b.c", "two", AuditOutcome.Success))]));

    [Fact]
    public void An_undeclared_code_reads_as_itself_and_an_ordinary_change()
    {
        var catalog = new ActionCatalog([new Fixed(new AuditActionDefinition("a.b.done", "Did it", AuditOutcome.Success))]);
        Assert.Equal("Did it", catalog.Describe("a.b.done").Description);
        Assert.Equal(new AuditActionDefinition("x.y.z", "x.y.z", AuditOutcome.Change), catalog.Describe("x.y.z"));
        Assert.Equal(["a.b.done"], catalog.CodesWith(AuditOutcome.Success));
    }
}

public sealed class AuditFilterTests
{
    [Fact]
    public void An_empty_filter_is_fine() => Assert.Null(AuditSearch.Problem(new AuditFilter()));

    [Theory]
    [InlineData(null, null, "bogus", null)]
    [InlineData(null, null, "1", null)]
    [InlineData(null, null, null, "not-a-guid")]
    [InlineData("2026-11-29T10:00:00Z", "2026-11-28T10:00:00Z", null, null)]
    public void Filters_that_cannot_run_are_refused(string? from, string? to, string? outcome, string? actor) =>
        Assert.NotNull(AuditSearch.Problem(new AuditFilter(
            from is null ? null : DateTimeOffset.Parse(from, System.Globalization.CultureInfo.InvariantCulture),
            to is null ? null : DateTimeOffset.Parse(to, System.Globalization.CultureInfo.InvariantCulture),
            Outcome: outcome, Actor: actor)));

    [Fact]
    public void System_and_known_outcomes_are_accepted()
    {
        Assert.Null(AuditSearch.Problem(new AuditFilter(Outcome: "Critical", Actor: "system")));
        Assert.NotNull(AuditSearch.Problem(new AuditFilter(EntityId: new string('x', 101))));
    }
}
