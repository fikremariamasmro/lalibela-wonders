using LalibelaWonders.Modules.Notifications.Persistence.Entities;
using LalibelaWonders.Shared.Persistence;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Notifications.Persistence;

public sealed class NotificationsDbContext(DbContextOptions<NotificationsDbContext> options) : ModuleDbContext(options)
{
    public const string Schema = "notifications";

    public DbSet<Delivery> Deliveries => Set<Delivery>();
    public DbSet<InboxItem> InboxItems => Set<InboxItem>();
    public DbSet<Preference> Preferences => Set<Preference>();
}
