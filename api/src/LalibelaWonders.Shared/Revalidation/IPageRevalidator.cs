namespace LalibelaWonders.Shared.Revalidation;

/// <summary>Tells the public apps that pages using these cache tags are out of date
/// (docs/standards/revalidation.md). Called by modules' outbox handlers in the worker; implemented by
/// LalibelaWonders.Senders.Revalidation. Throws when an app couldn't be told, so the outbox retries.</summary>
public interface IPageRevalidator
{
    Task RevalidateAsync(IReadOnlyCollection<string> tags, CancellationToken ct);
}

/// <summary>The tags pages share across modules.</summary>
public static class PageTags
{
    /// <summary>Every public page that shows an image: an image's texts or sizes changed.</summary>
    public const string Images = "images";
}
