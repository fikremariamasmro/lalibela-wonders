using LalibelaWonders.Modules.Bookings.Persistence.Entities;
using LalibelaWonders.Shared.Persistence;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Bookings.Persistence;

public sealed class BookingsDbContext(DbContextOptions<BookingsDbContext> options) : ModuleDbContext(options)
{
    public const string Schema = "bookings";

    public DbSet<Booking> Bookings => Set<Booking>();
    public DbSet<Quote> Quotes => Set<Quote>();
    public DbSet<QuoteLine> QuoteLines => Set<QuoteLine>();
    public DbSet<Traveller> Travellers => Set<Traveller>();
    public DbSet<StatusChange> StatusChanges => Set<StatusChange>();
    public DbSet<ReferenceCounter> ReferenceCounters => Set<ReferenceCounter>();
    public DbSet<Review> Reviews => Set<Review>();
}
