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
        ("Storage:ServiceUrl", "https://0123456789abcdef.r2.cloudflarestorage.com"),
        ("Storage:SecretKey", "r2-Yt6Wq1Lm9Zx3Vb8Np2Kc"),
        ("Storage:PublicBaseUrl", "https://img.lalibelawonderstours.com"),
    ];

    private static IConfiguration Without(string key, params (string, string?)[] extra) => Config([.. Good.Where(g => g.Item1 != key), .. extra]);

    [Theory]
    [InlineData("Storage:ServiceUrl", null, "Storage:ServiceUrl is missing")]
    [InlineData("Storage:SecretKey", "lalibela-rustfs-dev-only", "Storage:SecretKey")]
    [InlineData("Storage:PublicBaseUrl", "http://localhost:7208/lw-media", "Storage:PublicBaseUrl")]
    public void Storage_must_be_the_real_r2_bucket(string key, string? value, string problem) =>
        Assert.Contains(StartupSecrets.Problems(Without(key, (key, value)), issuesTokens: false), p => p.Contains(problem));

    [Fact]
    public void Creating_the_bucket_is_for_the_local_stack_only() =>
        Assert.Contains(StartupSecrets.Problems(Config([.. Good, ("Storage:CreateBucket", "true")]), issuesTokens: false), p => p.Contains("CreateBucket"));

    [Fact]
    public void The_worker_needs_a_real_revalidation_secret_and_targets()
    {
        Assert.Empty(StartupSecrets.Problems(Config(Good), issuesTokens: true)); // the API doesn't revalidate
        var worker = StartupSecrets.Problems(Config(Good), issuesTokens: false, revalidatesPages: true);
        Assert.Contains(worker, p => p.Contains("Revalidation:Secret is missing"));
        Assert.Contains(worker, p => p.Contains("Revalidation:Targets"));
        Assert.Contains(StartupSecrets.Problems(Config([.. Good, ("Revalidation:Secret", "lalibela-revalidate-dev-only-0123456789"), ("Revalidation:Targets:0", "http://web:3000")]),
            issuesTokens: false, revalidatesPages: true), p => p.Contains("Revalidation:Secret is a placeholder"));
        Assert.Empty(StartupSecrets.Problems(Config([.. Good, ("Revalidation:Secret", "Rv-7kQ2mX9pL4tW8zN1cB6hJ3sD5fG0aE"), ("Revalidation:Targets:0", "http://web:3000")]),
            issuesTokens: false, revalidatesPages: true));
    }

    [Fact]
    public void Two_factor_can_be_off_only_locally_and_optional_only_on_test()
    {
        Assert.Contains(StartupSecrets.Problems(Config([.. Good, ("Identity:TwoFactor", "off")]), issuesTokens: true), p => p.Contains("TwoFactor=off"));
        Assert.Contains(StartupSecrets.Problems(Config([.. Good, ("Identity:TwoFactor", "optional")]), issuesTokens: true), p => p.Contains("TwoFactor=optional"));
        Assert.Empty(StartupSecrets.Problems(Config([.. Good.Where(g => g.Item1 != "LW_ENVIRONMENT"), ("LW_ENVIRONMENT", "test"), ("Identity:TwoFactor", "optional")]), issuesTokens: true));
    }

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
