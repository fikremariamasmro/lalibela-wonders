using LalibelaWonders.Modules.Media.Persistence.Entities;
using LalibelaWonders.Shared.Persistence;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Media.Persistence;

public sealed class MediaDbContext(DbContextOptions<MediaDbContext> options) : ModuleDbContext(options)
{
    public const string Schema = "media";

    public DbSet<MediaAsset> Assets => Set<MediaAsset>();
    public DbSet<MediaVariant> Variants => Set<MediaVariant>();
    public DbSet<MediaText> Texts => Set<MediaText>();
}
