using LalibelaWonders.Modules.Catalog.Persistence.Entities;
using LalibelaWonders.Shared.Persistence;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Catalog.Persistence;

public sealed class CatalogDbContext(DbContextOptions<CatalogDbContext> options) : ModuleDbContext(options)
{
    public const string Schema = "catalog";

    public DbSet<Destination> Destinations => Set<Destination>();
    public DbSet<Attraction> Attractions => Set<Attraction>();
    public DbSet<Tour> Tours => Set<Tour>();
    public DbSet<TourDestination> TourDestinations => Set<TourDestination>();
    public DbSet<TourFestival> TourFestivals => Set<TourFestival>();
    public DbSet<TourDay> TourDays => Set<TourDay>();
    public DbSet<TourFaq> TourFaqs => Set<TourFaq>();
    public DbSet<PriceTier> PriceTiers => Set<PriceTier>();
    public DbSet<Departure> Departures => Set<Departure>();
    public DbSet<SeatHold> SeatHolds => Set<SeatHold>();
    public DbSet<Festival> Festivals => Set<Festival>();
    public DbSet<FestivalDateOverride> FestivalDateOverrides => Set<FestivalDateOverride>();
    public DbSet<Slug> Slugs => Set<Slug>();
}
