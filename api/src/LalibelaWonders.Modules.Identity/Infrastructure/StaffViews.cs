using LalibelaWonders.Modules.Identity.Contracts;
using LalibelaWonders.Modules.Identity.Persistence.Entities;

namespace LalibelaWonders.Modules.Identity.Infrastructure;

internal static class StaffViews
{
    public static string Status(User user) => user.InvitationPending ? "invited" : user.IsActive ? "active" : "deactivated";

    public static StaffUserResponse From(User user) => new(user.Id, user.Email, user.FullName,
        user.RoleCodes.Order(StringComparer.Ordinal).ToList(), Status(user), user.TwoFactorEnabled, user.LastSignInAtUtc, user.CreatedAtUtc);
}
