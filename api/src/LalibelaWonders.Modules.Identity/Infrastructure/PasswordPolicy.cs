namespace LalibelaWonders.Modules.Identity.Infrastructure;

/// <summary>The password rules (docs/modules/identity/domain-model.md): long enough, not built on
/// the email, not a well-known password. Messages name the rule, never echo the password.</summary>
internal static class PasswordPolicy
{
    public const int MinLength = 12;
    public const int MaxLength = 128;

    // The most common passwords at or above the minimum length; a long list adds little against
    // a 12-character minimum plus lockout.
    private static readonly HashSet<string> Common = new(StringComparer.OrdinalIgnoreCase)
    {
        "123456789012", "1234567890123", "password1234", "password12345", "qwertyuiop12", "qwerty123456",
        "iloveyou1234", "abc123456789", "aaaaaaaaaaaa", "111111111111", "000000000000", "passw0rd1234",
        "welcome12345", "letmein12345", "administrator", "lalibela1234", "lalibelawonders", "ethiopia1234",
    };

    public static string? Problem(string? password, string email)
    {
        if (string.IsNullOrEmpty(password) || password.Length < MinLength) return $"Use at least {MinLength} characters.";
        if (password.Length > MaxLength) return $"Use at most {MaxLength} characters.";
        if (password.Distinct().Count() < 4) return "Use a mix of different characters.";
        var local = email.Split('@')[0];
        if (local.Length >= 4 && password.Contains(local, StringComparison.OrdinalIgnoreCase)) return "Don't build the password on your email address.";
        if (Common.Contains(password)) return "That password is too common. Choose another.";
        return null;
    }
}
