using LalibelaWonders.Shared.Configuration;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace LalibelaWonders.UnitTests;

public sealed class StartupSecretsTests
{
    private static IConfiguration Config(params (string Key, string? Value)[] values) =>
        new ConfigurationBuilder().AddInMemoryCollection(values.Select(v => new KeyValuePair<string, string?>(v.Key, v.Value))).Build();

    private static readonly (string, string?)[] Good =
    [
        ("ConnectionStrings:Postgres", "Host=db;Database=lw;Username=lw;Password=Zq8!rT3vLp2#xW9m"),
        ("Jwt:SigningKey", "k3Y-9f2Lq8Vx1Rt7Wm4Zp6Ns0Bc5Hd3Jg"),
        ("DataProtection:KeyPath", "/app/dp-keys"),
        ("LW_ENVIRONMENT", "production"),
    ];

    [Fact]
    public void A_complete_configuration_has_no_problems() => Assert.Empty(StartupSecrets.Problems(Config(Good), issuesTokens: true));

    [Fact]
    public void The_published_development_database_password_is_refused()
    {
        var config = Config([.. Good.Where(g => g.Item1 != "ConnectionStrings:Postgres"),
            ("ConnectionStrings:Postgres", "Host=db;Database=lw;Username=lw;Password=lalibela_dev_only")]);
        Assert.Contains(StartupSecrets.Problems(config, issuesTokens: true), p => p.Contains("Postgres password"));
    }

    [Fact]
    public void A_short_or_placeholder_signing_key_is_refused()
    {
        var shortKey = Config([.. Good.Where(g => g.Item1 != "Jwt:SigningKey"), ("Jwt:SigningKey", "too-short")]);
        var placeholder = Config([.. Good.Where(g => g.Item1 != "Jwt:SigningKey"), ("Jwt:SigningKey", "replace-with-a-real-secret-at-least-32-characters")]);
        Assert.Contains(StartupSecrets.Problems(shortKey, issuesTokens: true), p => p.Contains("Jwt:SigningKey"));
        Assert.Contains(StartupSecrets.Problems(placeholder, issuesTokens: true), p => p.Contains("placeholder"));
    }

    [Fact]
    public void The_signing_key_is_only_required_where_tokens_are_issued()
    {
        var noKey = Config([.. Good.Where(g => g.Item1 != "Jwt:SigningKey")]);
        Assert.Empty(StartupSecrets.Problems(noKey, issuesTokens: false));
    }

    [Fact]
    public void Demo_seed_data_is_refused_in_production_only()
    {
        Assert.Contains(StartupSecrets.Problems(Config([.. Good, ("SeedMode", "Demo")]), issuesTokens: true), p => p.Contains("SeedMode"));
        var test = Config([.. Good.Where(g => g.Item1 != "LW_ENVIRONMENT"), ("LW_ENVIRONMENT", "test"), ("SeedMode", "Demo")]);
        Assert.Empty(StartupSecrets.Problems(test, issuesTokens: true));
    }

    [Fact]
    public void Problems_never_include_the_secret_value()
    {
        var config = Config([.. Good.Where(g => g.Item1 != "Jwt:SigningKey"), ("Jwt:SigningKey", "abc")]);
        Assert.DoesNotContain(StartupSecrets.Problems(config, issuesTokens: true), p => p.Contains("abc"));
    }
}
