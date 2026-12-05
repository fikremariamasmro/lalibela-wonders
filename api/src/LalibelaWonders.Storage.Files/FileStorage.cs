using System.Text.RegularExpressions;
using LalibelaWonders.Shared.Storage;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace LalibelaWonders.Storage.Files;

/// <summary>Where stored files live and where browsers load the public ones (Storage:* settings, ADR 0014).</summary>
public sealed record StorageOptions(string Root, string PublicBaseUrl)
{
    public static StorageOptions? From(IConfiguration configuration)
    {
        var section = configuration.GetSection("Storage");
        if (string.IsNullOrWhiteSpace(section["Root"])) return null;
        return new StorageOptions(
            Path.GetFullPath(section["Root"]!),
            (section["PublicBaseUrl"] ?? throw new InvalidOperationException("Storage:PublicBaseUrl is missing.")).TrimEnd('/'));
    }

    /// <summary>The files host and port, as requests name it (files.lalibelawonderstours.com; localhost:7208 locally).</summary>
    public string Authority => new Uri(PublicBaseUrl).Authority;
}

/// <summary>
/// Files on a disk shared by the API and the worker: a Docker volume on the servers (BranaPay's way: our own server,
/// no storage provider). Each write goes to a temporary file first and is then moved into place, so a reader never
/// sees half a file. Public files (<c>v/…</c>) are written once and never change; originals are never served.
/// </summary>
internal sealed partial class FileObjectStorage(StorageOptions options) : IObjectStorage
{
    [GeneratedRegex("^[A-Za-z0-9][A-Za-z0-9_.-]*(/[A-Za-z0-9][A-Za-z0-9_.-]*)*$")]
    private static partial Regex KeyShape();

    /// <summary>The file a key names, never outside the root.</summary>
    public string PathOf(string key)
    {
        if (!KeyShape().IsMatch(key) || key.Contains("..", StringComparison.Ordinal)) throw new ArgumentException($"Not a storage key: {key}", nameof(key));
        var path = Path.GetFullPath(Path.Combine(options.Root, key));
        if (!path.StartsWith(options.Root + Path.DirectorySeparatorChar, StringComparison.Ordinal)) throw new ArgumentException($"Not a storage key: {key}", nameof(key));
        return path;
    }

    public async Task PutAsync(string key, ReadOnlyMemory<byte> content, string contentType, bool isPublic, CancellationToken ct)
    {
        var path = PathOf(key);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var temporary = $"{path}.{Guid.NewGuid():N}.tmp";
        try
        {
            await File.WriteAllBytesAsync(temporary, content.ToArray(), ct);
            File.Move(temporary, path, overwrite: true);
        }
        finally
        {
            if (File.Exists(temporary)) File.Delete(temporary);
        }
    }

    public async Task<byte[]?> GetAsync(string key, CancellationToken ct)
    {
        var path = PathOf(key);
        return File.Exists(path) ? await File.ReadAllBytesAsync(path, ct) : null;
    }

    public Task DeleteAsync(string key, CancellationToken ct)
    {
        File.Delete(PathOf(key));
        return Task.CompletedTask;
    }

    public string PublicUrl(string key) => $"{options.PublicBaseUrl}/{key}";
}

/// <summary>
/// The files origin (BranaPay's pattern, for public pictures): the API answers the files host with <c>/v/…</c> only, and
/// <c>/v/…</c> nowhere else. Pictures go out with a type from an allowlist, cached for a year (a key never changes), and
/// may be shown on the other sites.
/// </summary>
public static class FilesOrigin
{
    /// <summary>Set on a files-host request, so the API's headers are the files origin's.</summary>
    public const string ItemKey = "lw.files-origin";
    public const string ImmutableCache = "public, max-age=31536000, immutable";

    private static readonly Dictionary<string, string> Types = new(StringComparer.OrdinalIgnoreCase)
    {
        [".avif"] = "image/avif", [".webp"] = "image/webp", [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg", [".png"] = "image/png",
    };

    public static IApplicationBuilder UseFilesOrigin(this IApplicationBuilder app) => app.Use(async (context, next) =>
    {
        var options = context.RequestServices.GetService<StorageOptions>();
        if (options is null) { await next(context); return; }
        var onFilesHost = string.Equals(context.Request.Host.Value, options.Authority, StringComparison.OrdinalIgnoreCase);
        var filePath = context.Request.Path.StartsWithSegments("/v");
        var shared = context.Request.Path.StartsWithSegments("/health") || context.Request.Path == "/robots.txt";
        if (onFilesHost != filePath && !(onFilesHost && shared))
        {
            context.Response.StatusCode = StatusCodes.Status404NotFound;
            return;
        }
        if (onFilesHost) context.Items[ItemKey] = true;
        await next(context);
    });

    public static void MapFilesOrigin(this IEndpointRouteBuilder app) =>
        app.MapMethods("/v/{**rest}", ["GET", "HEAD"], (string rest, IObjectStorage storage, HttpContext context) =>
        {
            if (storage is not FileObjectStorage files || !Types.TryGetValue(Path.GetExtension(rest), out var type)) return Results.NotFound();
            string path;
            try { path = files.PathOf($"v/{rest}"); }
            catch (ArgumentException) { return Results.NotFound(); }
            var file = new FileInfo(path);
            if (!file.Exists) return Results.NotFound();
            context.Response.Headers.CacheControl = ImmutableCache;
            return Results.File(path, type, lastModified: file.LastWriteTimeUtc,
                entityTag: new Microsoft.Net.Http.Headers.EntityTagHeaderValue($"\"{file.Length:x}-{file.LastWriteTimeUtc.Ticks:x}\""));
        }).AllowAnonymous().ExcludeFromDescription();
}

public static class FileStorageRegistration
{
    /// <summary>Registers <see cref="IObjectStorage"/> from Storage:*; without Storage:Root nothing is registered.</summary>
    public static IServiceCollection AddFileStorage(this IServiceCollection services, IConfiguration configuration)
    {
        var options = StorageOptions.From(configuration);
        if (options is null) return services;
        Directory.CreateDirectory(options.Root);
        services.AddSingleton(options);
        services.AddSingleton<IObjectStorage, FileObjectStorage>();
        return services;
    }
}
