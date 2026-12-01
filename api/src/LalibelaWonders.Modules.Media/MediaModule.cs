using LalibelaWonders.Modules.Media.Commands;
using LalibelaWonders.Modules.Media.Contracts;
using LalibelaWonders.Modules.Media.Infrastructure;
using LalibelaWonders.Modules.Media.Persistence;
using LalibelaWonders.Modules.Media.Queries;
using LalibelaWonders.Shared;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Media;
using LalibelaWonders.Shared.Outbox;
using LalibelaWonders.Shared.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace LalibelaWonders.Modules.Media;

/// <summary>The image library: upload, variants, texts per locale (docs/modules/media).</summary>
public sealed class MediaModule : IModule
{
    /// <summary>The file plus the form's other fields and multipart framing.</summary>
    private const long MaxRequestBytes = ImageProcessor.MaxBytes + 1024 * 1024;

    public string Code => "media";

    public void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddModuleDbContext<MediaDbContext>();
        services.AddSingleton<IPermissionCatalog, MediaPermissions>();
        services.AddSingleton<IAuditActionCatalog, MediaAuditCatalog>();
        services.AddScoped<AssetViews>();
        services.AddScoped<AssetCommandHandlers>();
        services.AddScoped<AssetQueryHandlers>();
        services.AddScoped<IMediaLookup, MediaLookup>();
        services.AddScoped<IOutboxHandler, VariantMaker>();
        services.AddScoped<IOutboxHandler, MediaRevalidation>();
    }

    public void MapEndpoints(IEndpointRouteBuilder app)
    {
        var root = app.MapGroup("/api/v1/media").WithTags("Media").RequireAuthorization();
        root.MapPost("/assets", UploadAsync).Accepts<IFormFile>("multipart/form-data");
        root.MapGet("/assets", (string? search, string? tag, string? status, bool? needsAlt, bool? archived, string? cursor, int? limit, int? page, int? pageSize, string? sort,
            string? scope, HttpContext http, AssetQueryHandlers h, CancellationToken ct) =>
            h.ListAsync(CallerOf(http), search, tag, status, needsAlt == true, archived == true, cursor, limit, ct, page, pageSize, sort, scope));
        root.MapGet("/assets/{id:guid}", (Guid id, HttpContext http, AssetQueryHandlers h, CancellationToken ct) => h.GetAsync(CallerOf(http), id, ct));
        root.MapPut("/assets/{id:guid}", (Guid id, UpdateAssetRequest body, HttpContext http, AssetCommandHandlers h, CancellationToken ct) => h.UpdateAsync(CallerOf(http), id, body, ct));
        root.MapPost("/assets/{id:guid}/archive", (Guid id, HttpContext http, AssetCommandHandlers h, CancellationToken ct) => h.ArchiveAsync(CallerOf(http), id, ct));
        root.MapPost("/assets/{id:guid}/restore", (Guid id, HttpContext http, AssetCommandHandlers h, CancellationToken ct) => h.RestoreAsync(CallerOf(http), id, ct));
        root.MapPost("/assets/{id:guid}/reprocess", (Guid id, HttpContext http, AssetCommandHandlers h, CancellationToken ct) => h.ReprocessAsync(CallerOf(http), id, ct));
        root.MapGet("/tags", (string? scope, HttpContext http, AssetQueryHandlers h, CancellationToken ct) => h.TagsAsync(CallerOf(http), scope, ct));
    }

    /// <summary>Reads the form itself (no antiforgery: the API takes bearer tokens, never cookies) after
    /// capping the body, so an oversize upload is refused before it is buffered.</summary>
    private static async Task<IResult> UploadAsync(HttpContext http, AssetCommandHandlers h, CancellationToken ct)
    {
        var caller = CallerOf(http);
        if (http.Request.ContentLength > MaxRequestBytes)
            return ApiResults.TooLarge($"That file is over {ImageProcessor.MaxBytes / 1024 / 1024} MB. Make it smaller and try again.");
        if (http.Features.Get<IHttpMaxRequestBodySizeFeature>() is { IsReadOnly: false } limit) limit.MaxRequestBodySize = MaxRequestBytes;
        if (!http.Request.HasFormContentType) return ApiResults.UnsupportedMediaType("Send the image as multipart/form-data in the field \"file\".");
        var form = await http.Request.ReadFormAsync(ct);
        return await h.UploadAsync(caller, form.Files.GetFile("file"), form["credit"], form["tags"], form["alt"], form["scope"], ct);
    }

    private static Caller CallerOf(HttpContext http) => Caller.From(http.User) ?? throw new InvalidOperationException("No signed-in caller on an authorized route.");
}
