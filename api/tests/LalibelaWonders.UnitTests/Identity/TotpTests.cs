using System.Text;
using LalibelaWonders.Modules.Identity.Infrastructure;
using Xunit;

namespace LalibelaWonders.UnitTests.Identity;

public sealed class TotpTests
{
    // RFC 6238 appendix B, SHA-1 key.
    private static readonly byte[] RfcSecret = Encoding.ASCII.GetBytes("12345678901234567890");

    [Theory]
    [InlineData(59L, "94287082")]
    [InlineData(1111111109L, "07081804")]
    [InlineData(1234567890L, "89005924")]
    [InlineData(2000000000L, "69279037")]
    public void Codes_match_the_RFC_6238_test_vectors(long unixSeconds, string expected) =>
        Assert.Equal(expected, Totp.Code(RfcSecret, Totp.StepAt(DateTimeOffset.FromUnixTimeSeconds(unixSeconds)), digits: 8));

    [Fact]
    public void A_code_is_accepted_one_step_either_side_and_never_twice()
    {
        var secret = Totp.NewSecret();
        var now = DateTimeOffset.FromUnixTimeSeconds(1_800_000_000);
        var step = Totp.StepAt(now);
        var bytes = Base32.Decode(secret);

        Assert.Equal(step, Totp.Verify(secret, Totp.Code(bytes, step), now, lastAcceptedStep: 0));
        Assert.Equal(step - 1, Totp.Verify(secret, Totp.Code(bytes, step - 1), now, 0));
        Assert.Equal(step + 1, Totp.Verify(secret, Totp.Code(bytes, step + 1), now, 0));
        Assert.Null(Totp.Verify(secret, Totp.Code(bytes, step - 2), now, 0));
        Assert.Null(Totp.Verify(secret, Totp.Code(bytes, step), now, lastAcceptedStep: step));
    }

    [Theory]
    [InlineData("")]
    [InlineData("12345")]
    [InlineData("1234567")]
    [InlineData("abcdef")]
    public void Malformed_codes_are_refused(string code) => Assert.Null(Totp.Verify(Totp.NewSecret(), code, DateTimeOffset.UtcNow, 0));

    [Fact]
    public void The_authenticator_uri_carries_issuer_account_and_secret()
    {
        var uri = Totp.OtpAuthUri("Lalibela Wonders", "dave@example.com", "ABC234");
        Assert.StartsWith("otpauth://totp/Lalibela%20Wonders:dave%40example.com?secret=ABC234", uri);
        Assert.Contains("digits=6", uri);
        Assert.Contains("period=30", uri);
    }
}

public sealed class Base32Tests
{
    [Theory]
    [InlineData("", "")]
    [InlineData("f", "MY")]
    [InlineData("foobar", "MZXW6YTBOI")]
    public void Encodes_the_RFC_4648_vectors(string text, string expected) => Assert.Equal(expected, Base32.Encode(Encoding.ASCII.GetBytes(text)));

    [Fact]
    public void Round_trips_random_secrets()
    {
        var bytes = System.Security.Cryptography.RandomNumberGenerator.GetBytes(20);
        Assert.Equal(bytes, Base32.Decode(Base32.Encode(bytes)));
        Assert.Equal(bytes, Base32.Decode(Base32.Encode(bytes).ToLowerInvariant()));
    }
}
