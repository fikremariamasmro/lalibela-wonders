using LalibelaWonders.Shared.Observability;
using Xunit;

namespace LalibelaWonders.UnitTests;

public sealed class CorrelationTests
{
    [Theory]
    [InlineData("abc12345", true)]
    [InlineData("0f8fad5b-d9cb-469f-a165-70867728950e", true)]
    [InlineData("short", false)]
    [InlineData("has spaces in it", false)]
    [InlineData("<script>alert(1)</script>", false)]
    [InlineData(null, false)]
    public void Only_safe_ids_are_accepted_from_callers(string? id, bool valid) => Assert.Equal(valid, Correlation.IsValid(id));

    [Fact]
    public void An_id_is_current_only_inside_its_scope()
    {
        Assert.Null(Correlation.Current);
        using (Correlation.Begin("outer-123"))
        {
            Assert.Equal("outer-123", Correlation.Current);
            using (Correlation.Begin("inner-456")) Assert.Equal("inner-456", Correlation.Current);
            Assert.Equal("outer-123", Correlation.Current);
        }
        Assert.Null(Correlation.Current);
    }
}
