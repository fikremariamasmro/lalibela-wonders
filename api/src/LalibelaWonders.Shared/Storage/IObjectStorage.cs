namespace LalibelaWonders.Shared.Storage;

/// <summary>Object storage for files (ADR 0014): R2 on the servers, RustFS locally. Keys are paths
/// such as <c>v/&lt;id&gt;/1/640.webp</c>. Implemented by an adapter, so modules never see the provider.</summary>
public interface IObjectStorage
{
    /// <summary>Stores an object. A public one is served as immutable: its key must never be reused for other bytes.</summary>
    Task PutAsync(string key, ReadOnlyMemory<byte> content, string contentType, bool isPublic, CancellationToken ct);

    /// <summary>The object's bytes, or null if there is none.</summary>
    Task<byte[]?> GetAsync(string key, CancellationToken ct);

    Task DeleteAsync(string key, CancellationToken ct);

    /// <summary>The address a browser loads a public object from.</summary>
    string PublicUrl(string key);
}
