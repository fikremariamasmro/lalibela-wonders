using LalibelaWonders.Modules.Payments.Persistence.Entities;
using LalibelaWonders.Shared.Persistence;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Payments.Persistence;

public sealed class PaymentsDbContext(DbContextOptions<PaymentsDbContext> options) : ModuleDbContext(options)
{
    public const string Schema = "payments";

    public DbSet<PaymentRequest> Requests => Set<PaymentRequest>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<PaymentInstructions> Instructions => Set<PaymentInstructions>();
    public DbSet<ExchangeRate> Rates => Set<ExchangeRate>();
}
