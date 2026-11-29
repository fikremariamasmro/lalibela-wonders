using LalibelaWonders.Shared.Auth;

namespace LalibelaWonders.Modules.Identity.Infrastructure;

/// <summary>Turns roles into permission codes from every module's <see cref="IPermissionCatalog"/>.
/// Admin holds every code.</summary>
internal sealed class PermissionResolver(IEnumerable<IPermissionCatalog> catalogs)
{
    private readonly IReadOnlyList<PermissionDefinition> all = catalogs.SelectMany(c => c.Permissions).ToList();

    public IReadOnlyList<PermissionDefinition> All => all;

    public IReadOnlyList<string> For(IEnumerable<string> roles)
    {
        var set = roles.ToHashSet(StringComparer.Ordinal);
        return all.Where(p => set.Contains(Roles.Admin) || p.Roles.Any(set.Contains)).Select(p => p.Code).Distinct().Order(StringComparer.Ordinal).ToList();
    }
}
