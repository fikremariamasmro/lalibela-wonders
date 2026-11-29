using LalibelaWonders.Modules.Identity.Infrastructure;
using LalibelaWonders.Shared.Auth;
using Xunit;

namespace LalibelaWonders.UnitTests.Identity;

public sealed class PasswordPolicyTests
{
    [Theory]
    [InlineData("short")]
    [InlineData("aaaaaaaaaaaaaa")]
    [InlineData("password1234")]
    [InlineData("dave.lalibela-2027")]
    public void Weak_passwords_are_refused(string password) => Assert.NotNull(PasswordPolicy.Problem(password, "dave.lalibela@example.com"));

    [Fact]
    public void A_long_varied_password_is_accepted() => Assert.Null(PasswordPolicy.Problem("Rock-hewn churches at dawn 7", "dave@example.com"));

    [Fact]
    public void The_message_never_echoes_the_password()
    {
        var problem = PasswordPolicy.Problem("password1234", "x@example.com");
        Assert.DoesNotContain("password1234", problem);
    }
}

public sealed class SecretTokenTests
{
    [Fact]
    public void Tokens_are_random_and_only_their_hash_is_comparable()
    {
        var a = SecretTokens.New();
        var b = SecretTokens.New();
        Assert.NotEqual(a, b);
        Assert.Equal(SecretTokens.Hash(a), SecretTokens.Hash(a));
        Assert.Equal(64, SecretTokens.Hash(a).Length);
        Assert.DoesNotContain(a, SecretTokens.Hash(a));
    }

    [Fact]
    public void Recovery_codes_use_an_unambiguous_alphabet_and_normalise()
    {
        var code = SecretTokens.NewRecoveryCode();
        Assert.Equal(10, code.Length);
        Assert.DoesNotContain(code, c => "01OIL".Contains(c));
        Assert.Equal(code, SecretTokens.NormalizeRecoveryCode($"{code[..5].ToLowerInvariant()}-{code[5..]} "));
    }
}

public sealed class PermissionResolverTests
{
    private sealed class Catalog(params PermissionDefinition[] definitions) : IPermissionCatalog
    {
        public IEnumerable<PermissionDefinition> Permissions => definitions;
    }

    private static readonly PermissionResolver Resolver = new([
        new Catalog(new PermissionDefinition("catalog.tour.edit", "Edit tours", false, Roles.Editor), new PermissionDefinition("payments.record", "Record payments", true, Roles.BookingsManager)),
        new Catalog(new PermissionDefinition("identity.user.manage", "Manage staff", true)),
    ]);

    [Fact]
    public void Admin_holds_every_code() =>
        Assert.Equal(["catalog.tour.edit", "identity.user.manage", "payments.record"], Resolver.For([Roles.Admin]));

    [Fact]
    public void Other_roles_hold_only_what_their_modules_grant()
    {
        Assert.Equal(["catalog.tour.edit"], Resolver.For([Roles.Editor]));
        Assert.Equal(["catalog.tour.edit", "payments.record"], Resolver.For([Roles.Editor, Roles.BookingsManager]));
        Assert.Empty(Resolver.For([Roles.Guide]));
    }
}
