using LalibelaWonders.Modules.Identity.Persistence.Entities;
using Microsoft.AspNetCore.Identity;

namespace LalibelaWonders.Modules.Identity.Infrastructure;

/// <summary>Password hashing with ASP.NET Core's PBKDF2 hasher. A sign-in for an unknown email is
/// checked against a dummy hash so it takes as long as a real one.</summary>
internal sealed class Passwords
{
    private readonly PasswordHasher<User> hasher = new();
    private readonly string dummyHash;

    public Passwords() => dummyHash = hasher.HashPassword(new User(), SecretTokens.New());

    public string Hash(User user, string password) => hasher.HashPassword(user, password);

    /// <summary>Whether the password matches; <paramref name="rehash"/> when the stored format should be upgraded.</summary>
    public bool Verify(User user, string password, out bool rehash)
    {
        rehash = false;
        if (string.IsNullOrEmpty(user.PasswordHash))
        {
            VerifyDummy(password);
            return false;
        }
        var result = hasher.VerifyHashedPassword(user, user.PasswordHash, password);
        rehash = result == PasswordVerificationResult.SuccessRehashNeeded;
        return result != PasswordVerificationResult.Failed;
    }

    public void VerifyDummy(string password) => hasher.VerifyHashedPassword(new User(), dummyHash, password ?? "");
}
