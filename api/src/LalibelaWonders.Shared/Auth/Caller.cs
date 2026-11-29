using System.Security.Claims;

namespace LalibelaWonders.Shared.Auth;

/// <summary>The signed-in staff user a request is made by, read from the access token's claims.
/// Modules learn who is calling only through this, never from Identity's tables.</summary>
public sealed record Caller(Guid UserId, string Email, string Name, IReadOnlySet<string> Permissions)
{
    public static class ClaimTypes
    {
        public const string Subject = "sub";
        public const string Email = "email";
        public const string Name = "name";
        public const string Permission = "perm";
        public const string SecurityVersion = "sv";
        public const string Session = "sid";
    }

    public bool HasPermission(string code) => Permissions.Contains(code);

    /// <summary>The caller of an authenticated request, or null for an anonymous one.</summary>
    public static Caller? From(ClaimsPrincipal principal)
    {
        if (principal.Identity?.IsAuthenticated != true) return null;
        if (!Guid.TryParse(principal.FindFirst(ClaimTypes.Subject)?.Value, out var userId)) return null;
        return new Caller(
            userId,
            principal.FindFirst(ClaimTypes.Email)?.Value ?? "",
            principal.FindFirst(ClaimTypes.Name)?.Value ?? "",
            principal.FindAll(ClaimTypes.Permission).Select(c => c.Value).ToHashSet(StringComparer.Ordinal));
    }
}
