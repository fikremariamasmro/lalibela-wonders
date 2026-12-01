using LalibelaWonders.Modules.Identity.Persistence;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Notifications;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Identity.Infrastructure;

/// <summary>Where to reach a staff member, for Notifications (Shared <see cref="IStaffDirectory"/>), and
/// who they are, for the audit log and other modules (<see cref="IStaffNames"/>).</summary>
internal sealed class StaffDirectory(IdentityDbContext db, PermissionResolver permissions) : IStaffDirectory, IStaffNames
{
    public async Task<IReadOnlyList<Guid>> WithPermissionAsync(string permission, CancellationToken ct)
    {
        var granting = permissions.All.Where(p => p.Code == permission).SelectMany(p => p.Roles).Append(Roles.Admin).Distinct().ToList();
        return await db.Users.AsNoTracking().Where(u => u.IsActive && u.Roles.Any(r => granting.Contains(r.RoleCode))).Select(u => u.Id).ToListAsync(ct);
    }

    public async Task<IReadOnlyDictionary<Guid, StaffName>> FindAsync(IReadOnlyCollection<Guid> userIds, CancellationToken ct)
    {
        if (userIds.Count == 0) return new Dictionary<Guid, StaffName>();
        return await db.Users.AsNoTracking().Where(u => userIds.Contains(u.Id))
            .Select(u => new StaffName(u.Id, u.FullName, u.Email))
            .ToDictionaryAsync(u => u.UserId, ct);
    }

    public async Task<StaffContact?> FindAsync(Guid userId, CancellationToken ct)
    {
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return null;
        var subscriptions = await db.PushSubscriptions.AsNoTracking().Where(s => s.UserId == userId)
            .Select(s => new PushTarget(s.Id, s.Endpoint, s.P256dh, s.Auth)).ToListAsync(ct);
        return new StaffContact(user.Id, user.Email, user.FullName, user.IsActive, subscriptions);
    }

    public Task<PushTarget?> FindPushSubscriptionAsync(Guid subscriptionId, CancellationToken ct) =>
        db.PushSubscriptions.AsNoTracking().Where(s => s.Id == subscriptionId)
            .Select(s => new PushTarget(s.Id, s.Endpoint, s.P256dh, s.Auth)).FirstOrDefaultAsync(ct);

    public async Task RemovePushSubscriptionAsync(Guid subscriptionId, CancellationToken ct) =>
        await db.PushSubscriptions.Where(s => s.Id == subscriptionId).ExecuteDeleteAsync(ct);
}
