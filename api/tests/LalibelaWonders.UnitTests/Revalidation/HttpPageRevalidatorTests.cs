using System.Net;
using LalibelaWonders.Senders.Revalidation;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace LalibelaWonders.UnitTests.Revalidation;

public sealed class HttpPageRevalidatorTests
{
    private sealed class Apps(Func<HttpRequestMessage, HttpStatusCode> answer) : HttpMessageHandler
    {
        public List<(Uri Url, string? Auth, string Body)> Seen { get; } = [];

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Seen.Add((request.RequestUri!, request.Headers.Authorization?.ToString(), await request.Content!.ReadAsStringAsync(ct)));
            return new HttpResponseMessage(answer(request));
        }
    }

    private static (HttpPageRevalidator, Apps) Make(Func<HttpRequestMessage, HttpStatusCode> answer, string? secret = "s3cret-s3cret-s3cret-s3cret-s3cret", params string[] targets)
    {
        var apps = new Apps(answer);
        var options = new RevalidationOptions([.. targets.Select(t => new Uri(t + "/"))], secret);
        return (new HttpPageRevalidator(new HttpClient(apps), options, NullLogger<HttpPageRevalidator>.Instance), apps);
    }

    [Fact]
    public async Task Tells_every_app_with_the_secret()
    {
        var (revalidator, apps) = Make(_ => HttpStatusCode.OK, targets: ["http://web:3000", "http://shop:3000"]);
        await revalidator.RevalidateAsync(["tour:1", "tours", "tours"], CancellationToken.None);
        Assert.Equal(["http://web:3000/api/revalidate", "http://shop:3000/api/revalidate"], apps.Seen.Select(s => s.Url.ToString()));
        Assert.All(apps.Seen, s => Assert.Equal("Bearer s3cret-s3cret-s3cret-s3cret-s3cret", s.Auth));
        Assert.Equal("{\"tags\":[\"tour:1\",\"tours\"]}", apps.Seen[0].Body);
    }

    [Fact]
    public async Task Tells_the_others_then_fails_when_one_app_is_down()
    {
        var (revalidator, apps) = Make(r => r.RequestUri!.Host == "web" ? HttpStatusCode.BadGateway : HttpStatusCode.OK, targets: ["http://web:3000", "http://shop:3000"]);
        var error = await Assert.ThrowsAsync<HttpRequestException>(() => revalidator.RevalidateAsync(["tours"], CancellationToken.None));
        Assert.Contains("web:3000 answered 502", error.Message);
        Assert.Equal(2, apps.Seen.Count);
    }

    [Fact]
    public async Task Sends_nothing_when_not_configured()
    {
        var (revalidator, apps) = Make(_ => HttpStatusCode.OK, secret: null, targets: ["http://web:3000"]);
        await revalidator.RevalidateAsync(["tours"], CancellationToken.None);
        Assert.Empty(apps.Seen);
    }
}
