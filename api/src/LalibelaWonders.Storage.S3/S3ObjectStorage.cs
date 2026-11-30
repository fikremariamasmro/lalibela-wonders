using System.Net;
using Amazon.Runtime;
using Amazon.S3;
using Amazon.S3.Model;
using LalibelaWonders.Shared.Hosting;
using LalibelaWonders.Shared.Storage;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace LalibelaWonders.Storage.S3;

/// <summary>Where the bucket is and how it is reached (Storage:* settings, docs/standards/environments.md).</summary>
public sealed record StorageOptions(string ServiceUrl, string Bucket, string AccessKey, string SecretKey, string Region, string PublicBaseUrl, bool CreateBucket)
{
    public static StorageOptions? From(IConfiguration configuration)
    {
        var section = configuration.GetSection("Storage");
        if (string.IsNullOrWhiteSpace(section["ServiceUrl"])) return null;
        return new StorageOptions(
            section["ServiceUrl"]!.TrimEnd('/'),
            section["Bucket"] ?? throw new InvalidOperationException("Storage:Bucket is missing."),
            section["AccessKey"] ?? throw new InvalidOperationException("Storage:AccessKey is missing."),
            section["SecretKey"] ?? throw new InvalidOperationException("Storage:SecretKey is missing."),
            string.IsNullOrWhiteSpace(section["Region"]) ? "auto" : section["Region"]!,
            (section["PublicBaseUrl"] ?? throw new InvalidOperationException("Storage:PublicBaseUrl is missing.")).TrimEnd('/'),
            bool.TryParse(section["CreateBucket"], out var create) && create);
    }
}

/// <summary>Cloudflare R2 on the servers and RustFS locally, through the S3 API (ADR 0014).</summary>
internal sealed class S3ObjectStorage(IAmazonS3 s3, StorageOptions options) : IObjectStorage
{
    public const string ImmutableCache = "public, max-age=31536000, immutable";

    public async Task PutAsync(string key, ReadOnlyMemory<byte> content, string contentType, bool isPublic, CancellationToken ct)
    {
        using var body = new MemoryStream(content.ToArray(), writable: false);
        var request = new PutObjectRequest
        {
            BucketName = options.Bucket,
            Key = key,
            InputStream = body,
            ContentType = contentType,
            AutoCloseStream = false,
            // R2 accepts neither aws-chunked uploads nor streaming signatures.
            UseChunkEncoding = false,
            DisablePayloadSigning = options.ServiceUrl.StartsWith("https://", StringComparison.OrdinalIgnoreCase),
        };
        request.Headers.CacheControl = isPublic ? ImmutableCache : "private, no-store";
        await s3.PutObjectAsync(request, ct);
    }

    public async Task<byte[]?> GetAsync(string key, CancellationToken ct)
    {
        try
        {
            using var response = await s3.GetObjectAsync(options.Bucket, key, ct);
            using var buffer = new MemoryStream();
            await response.ResponseStream.CopyToAsync(buffer, ct);
            return buffer.ToArray();
        }
        catch (AmazonS3Exception e) when (e.StatusCode == HttpStatusCode.NotFound)
        {
            return null;
        }
    }

    public async Task DeleteAsync(string key, CancellationToken ct) => await s3.DeleteObjectAsync(options.Bucket, key, ct);

    public string PublicUrl(string key) => $"{options.PublicBaseUrl}/{key}";
}

/// <summary>Locally and in tests only (Storage:CreateBucket): creates the bucket and lets anyone read
/// <c>v/*</c>, as the public R2 domain does on the servers. R2 buckets are created by hand.</summary>
internal sealed class EnsureBucket(IAmazonS3 s3, StorageOptions options, ILogger<EnsureBucket> logger) : IStartupTask
{
    public async Task RunAsync(CancellationToken ct)
    {
        if (!options.CreateBucket) return;
        try
        {
            await s3.PutBucketAsync(new PutBucketRequest { BucketName = options.Bucket }, ct);
            logger.LogInformation("Created storage bucket {Bucket}", options.Bucket);
        }
        catch (AmazonS3Exception e) when (e.ErrorCode is "BucketAlreadyOwnedByYou" or "BucketAlreadyExists")
        {
        }
        var policy = $$"""
            {"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"AWS":["*"]},"Action":["s3:GetObject"],"Resource":["arn:aws:s3:::{{options.Bucket}}/v/*"]}]}
            """;
        await s3.PutBucketPolicyAsync(new PutBucketPolicyRequest { BucketName = options.Bucket, Policy = policy }, ct);
    }
}

public static class S3StorageRegistration
{
    /// <summary>Registers <see cref="IObjectStorage"/> from Storage:*; without Storage:ServiceUrl nothing is registered.</summary>
    public static IServiceCollection AddS3Storage(this IServiceCollection services, IConfiguration configuration)
    {
        var options = StorageOptions.From(configuration);
        if (options is null) return services;
        services.AddSingleton(options);
        services.AddSingleton<IAmazonS3>(_ => new AmazonS3Client(new BasicAWSCredentials(options.AccessKey, options.SecretKey), new AmazonS3Config
        {
            ServiceURL = options.ServiceUrl,
            AuthenticationRegion = options.Region,
            ForcePathStyle = true,
            RequestChecksumCalculation = RequestChecksumCalculation.WHEN_REQUIRED,
            ResponseChecksumValidation = ResponseChecksumValidation.WHEN_REQUIRED,
            Timeout = TimeSpan.FromSeconds(60),
            MaxErrorRetry = 3,
        }));
        services.AddSingleton<IObjectStorage, S3ObjectStorage>();
        services.AddScoped<IStartupTask, EnsureBucket>();
        return services;
    }
}
