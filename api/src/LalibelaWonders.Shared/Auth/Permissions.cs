namespace LalibelaWonders.Shared.Auth;

/// <summary>The staff roles. Fixed in code (docs/modules/identity/permissions.md); each module
/// says which roles get each of its permission codes.</summary>
public static class Roles
{
    public const string Admin = "Admin";
    public const string Editor = "Editor";
    public const string BookingsManager = "BookingsManager";
    public const string ShopManager = "ShopManager";
    public const string Guide = "Guide";

    public static readonly IReadOnlyList<string> All = [Admin, Editor, BookingsManager, ShopManager, Guide];

    public static bool IsKnown(string role) => All.Contains(role, StringComparer.Ordinal);
}

/// <summary>One permission code a module owns, and the roles (besides Admin, which holds every code) that get it.</summary>
public sealed record PermissionDefinition(string Code, string Description, bool Sensitive, params string[] Roles);

/// <summary>Registered by each module for its own codes. Identity collects them all to issue tokens and show the team screen.</summary>
public interface IPermissionCatalog
{
    IEnumerable<PermissionDefinition> Permissions { get; }
}
