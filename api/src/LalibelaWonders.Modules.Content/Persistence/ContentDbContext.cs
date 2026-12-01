using LalibelaWonders.Modules.Content.Persistence.Entities;
using LalibelaWonders.Shared.Persistence;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Content.Persistence;

public sealed class ContentDbContext(DbContextOptions<ContentDbContext> options) : ModuleDbContext(options)
{
    public const string Schema = "content";

    public DbSet<Page> Pages => Set<Page>();
    public DbSet<PageFaq> PageFaqs => Set<PageFaq>();
    public DbSet<PageLink> PageLinks => Set<PageLink>();
    public DbSet<PageSlug> PageSlugs => Set<PageSlug>();
    public DbSet<SiteSettings> SiteSettings => Set<SiteSettings>();
    public DbSet<Redirect> Redirects => Set<Redirect>();
}
