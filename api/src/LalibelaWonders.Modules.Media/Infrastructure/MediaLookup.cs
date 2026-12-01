using LalibelaWonders.Modules.Media.Persistence;
using LalibelaWonders.Shared.Localization;
using LalibelaWonders.Shared.Media;
using LalibelaWonders.Shared.Storage;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Media.Infrastructure;

/// <summary>Images for other modules' pages (Shared <see cref="IMediaLookup"/>).</summary>
internal sealed class MediaLookup(MediaDbContext db, IObjectStorage storage) : IMediaLookup
{
    public async Task<IReadOnlyDictionary<Guid, MediaImage>> FindAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct)
    {
        if (ids.Count == 0) return new Dictionary<Guid, MediaImage>();
        var assets = await db.Assets.AsNoTracking().AsSplitQuery().Include(a => a.Texts).Include(a => a.Variants)
            .Where(a => ids.Contains(a.Id)).ToListAsync(ct);
        return assets.ToDictionary(a => a.Id, a =>
        {
            var sources = a.Status == MediaStatus.Ready
                ? a.Variants.Where(v => v.Revision == a.Revision).OrderBy(v => v.Format).ThenBy(v => v.Width)
                    .Select(v => new MediaSource(v.Format, v.Width, v.Height, storage.PublicUrl(v.StorageKey))).ToList()
                : [];
            var alt = a.Texts.Where(t => !string.IsNullOrWhiteSpace(t.Alt)).ToDictionary(t => t.Locale, t => t.Alt!);
            var caption = a.Texts.Where(t => !string.IsNullOrWhiteSpace(t.Caption)).ToDictionary(t => t.Locale, t => t.Caption!);
            return new MediaImage(a.Id, a.Width, a.Height, a.Color, a.Placeholder, alt, caption, a.Credit, alt.ContainsKey(Locales.Default), sources, a.Scope);
        });
    }
}
