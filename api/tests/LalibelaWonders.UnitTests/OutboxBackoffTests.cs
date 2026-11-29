using LalibelaWonders.Shared.Outbox;
using Xunit;

namespace LalibelaWonders.UnitTests;

public sealed class OutboxBackoffTests
{
    [Fact]
    public void Retries_wait_longer_each_time_up_to_an_hour()
    {
        var delays = Enumerable.Range(1, 12).Select(OutboxDispatcher.Backoff).ToList();
        Assert.Equal(TimeSpan.FromSeconds(15), delays[0]);
        Assert.True(delays.Zip(delays.Skip(1)).All(pair => pair.Second >= pair.First));
        Assert.Equal(TimeSpan.FromHours(1), delays[^1]);
    }
}
