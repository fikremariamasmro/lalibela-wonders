using System.Text.Json;
using LalibelaWonders.Shared.Outbox;
using LalibelaWonders.Shared.Payments;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Shop.Infrastructure;

/// <summary>Carries out <c>payments.payment_recorded</c> for orders: updates what is paid and, once the total is covered,
/// moves a placed order to <c>paid</c> (<see cref="OrderSettlement"/>).</summary>
internal sealed class PaymentRecordedHandler(ShopStore store, OrderSettlement settle) : IOutboxHandler
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public string Type => PaymentEvents.RecordedFor(OrderOwner.Type);

    public async Task HandleAsync(OutboxMessage message, CancellationToken ct)
    {
        var e = JsonSerializer.Deserialize<PaymentRecorded>(message.Payload, Json);
        if (e is null || e.OwnerType != OrderOwner.Type) return;
        await using var tx = await store.Db.Database.BeginTransactionAsync(ct);
        var o = await store.Db.Orders.Include(x => x.Lines).FirstOrDefaultAsync(x => x.Id == e.OwnerId, ct);
        if (o is null) return;
        o.PaidCents = e.PaidUsdCents;
        o.UpdatedAtUtc = store.Now;
        await settle.IfPaidAsync(o, ct);
        await store.Db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }
}
