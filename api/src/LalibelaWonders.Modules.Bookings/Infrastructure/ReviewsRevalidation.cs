using LalibelaWonders.Shared.Outbox;
using LalibelaWonders.Shared.Revalidation;

namespace LalibelaWonders.Modules.Bookings.Infrastructure;

/// <summary>Carries out <c>bookings.reviews_changed</c>: the sites refresh the pages that show reviews (docs/standards/revalidation.md).</summary>
internal sealed class ReviewsRevalidation(IPageRevalidator revalidator) : IOutboxHandler
{
    public string Type => BookingsMessages.ReviewsChanged;
    public Task HandleAsync(OutboxMessage message, CancellationToken ct) => revalidator.RevalidateAsync(["reviews"], ct);
}
