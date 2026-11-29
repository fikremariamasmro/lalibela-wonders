using LalibelaWonders.Modules.Identity.Persistence;
using LalibelaWonders.Modules.Identity.Persistence.Entities;
using LalibelaWonders.Shared.Notifications;
using Microsoft.AspNetCore.DataProtection;

namespace LalibelaWonders.Modules.Identity.Infrastructure;

/// <summary>Stages Identity's notifications (docs/modules/identity/workflows.md#notifications-raised)
/// in the same save as the change.</summary>
internal sealed class IdentityNotifier(IDataProtectionProvider protection, IdentityOptions options)
{
    public string AdminUrl(string path) => $"{options.AdminPublicUrl}/en{path}";

    public void Send(IdentityDbContext db, string eventCode, User user, Dictionary<string, string>? fields = null)
    {
        var all = new Dictionary<string, string>(fields ?? [], StringComparer.Ordinal)
        {
            ["name"] = user.FullName,
            ["email"] = user.Email,
        };
        NotificationRequests.Stage(db, protection, eventCode, new NotificationRecipient(user.Id, user.Email, user.FullName), all);
    }
}
