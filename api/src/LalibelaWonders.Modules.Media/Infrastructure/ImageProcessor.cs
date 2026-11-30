using NetVips;

namespace LalibelaWonders.Modules.Media.Infrastructure;

internal enum ImageKind { Unknown, Jpeg, Png, Webp, Avif, Heic, Gif, Svg }

/// <summary>An upload that can't become an asset; the message is shown to the editor.</summary>
internal sealed class ImageRefusedException(string message) : Exception(message);

/// <summary>The stripped, upright, sRGB original ready to store.</summary>
internal sealed record PreparedImage(byte[] Bytes, string ContentType, int Width, int Height, bool HasAlpha);

internal sealed record EncodedVariant(string Format, int Width, int Height, byte[] Bytes)
{
    public string Extension => Format == "jpeg" ? "jpg" : Format;
    public string ContentType => $"image/{Format}";
}

internal sealed record ProcessedImage(IReadOnlyList<EncodedVariant> Variants, string Placeholder, string Color);

/// <summary>All image work, with libvips (ADR 0014; rules in docs/modules/media/domain-model.md).</summary>
internal static class ImageProcessor
{
    public const long MaxBytes = 20 * 1024 * 1024;
    public const long MaxPixels = 60_000_000;
    public const int MinShortSide = 200;
    public static readonly int[] Widths = [320, 640, 960, 1280, 1600, 2048];

    /// <summary>The type from the file's first bytes; names and browser-sent types are ignored.</summary>
    public static ImageKind Sniff(ReadOnlySpan<byte> b)
    {
        if (b.Length >= 3 && b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF) return ImageKind.Jpeg;
        if (b.Length >= 8 && b[..8].SequenceEqual((ReadOnlySpan<byte>)[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])) return ImageKind.Png;
        if (b.Length >= 12 && b[..4].SequenceEqual("RIFF"u8) && b[8..12].SequenceEqual("WEBP"u8)) return ImageKind.Webp;
        if (b.Length >= 4 && b[..4].SequenceEqual("GIF8"u8)) return ImageKind.Gif;
        if (b.Length >= 12 && b[4..8].SequenceEqual("ftyp"u8))
        {
            // The ISO base media "ftyp" box: major brand, minor version, then compatible brands.
            var boxSize = Math.Min(b.Length, (int)Math.Min(64, (uint)(b[0] << 24 | b[1] << 16 | b[2] << 8 | b[3])));
            var brands = new List<string>();
            for (var i = 8; i + 4 <= boxSize; i += 4) if (i != 12) brands.Add(System.Text.Encoding.ASCII.GetString(b.Slice(i, 4)));
            if (brands.Contains("avis")) return ImageKind.Gif; // an AVIF sequence: animated
            if (brands.Contains("avif")) return ImageKind.Avif;
            if (brands.Any(x => x is "heic" or "heix" or "hevc" or "hevx" or "heim" or "heis" or "mif1" or "msf1")) return ImageKind.Heic;
            return ImageKind.Unknown;
        }
        var head = System.Text.Encoding.UTF8.GetString(b[..Math.Min(b.Length, 256)]).TrimStart('﻿', ' ', '\t', '\r', '\n');
        if (head.StartsWith("<svg", StringComparison.OrdinalIgnoreCase) || (head.StartsWith("<?xml", StringComparison.OrdinalIgnoreCase) && head.Contains("<svg", StringComparison.OrdinalIgnoreCase)))
            return ImageKind.Svg;
        return ImageKind.Unknown;
    }

    /// <summary>Checks limits from the header, then decodes, rotates upright, converts to sRGB and
    /// re-encodes with no metadata at all (EXIF, GPS, XMP, IPTC).</summary>
    public static PreparedImage Prepare(byte[] bytes)
    {
        Image image;
        try
        {
            image = Image.NewFromBuffer(bytes, access: Enums.Access.Random, failOn: Enums.FailOn.Error);
        }
        catch (VipsException)
        {
            throw new ImageRefusedException("That file isn't an image we can read. Export it as JPEG and try again.");
        }
        try
        {
            if (image.Contains("n-pages") && image.Get("n-pages") is int pages && pages > 1)
                throw new ImageRefusedException("Animated images can't be used. Upload a still photo.");
            if ((long)image.Width * image.Height > MaxPixels)
                throw new ImageRefusedException($"That image is over {MaxPixels / 1_000_000} megapixels. Make it smaller and try again.");

            using var upright = image.Autorot();
            if (Math.Min(upright.Width, upright.Height) < MinShortSide)
                throw new ImageRefusedException($"That image is too small: at least {MinShortSide} px on its short side.");
            using var srgb = ToSrgb(upright);
            var hasAlpha = srgb.HasAlpha();
            var encoded = hasAlpha
                ? srgb.PngsaveBuffer(compression: 6, keep: Enums.ForeignKeep.None)
                : srgb.JpegsaveBuffer(q: 92, optimizeCoding: true, interlace: true, keep: Enums.ForeignKeep.None);
            return new PreparedImage(encoded, hasAlpha ? "image/png" : "image/jpeg", srgb.Width, srgb.Height, hasAlpha);
        }
        catch (VipsException)
        {
            throw new ImageRefusedException("That image is damaged or incomplete. Export it again and try again.");
        }
        finally
        {
            image.Dispose();
        }
    }

    /// <summary>Every width up to the original's in AVIF, WebP and JPEG (PNG when transparent), plus the placeholder and average colour.</summary>
    public static ProcessedImage Process(byte[] original, bool hasAlpha)
    {
        using var probe = Image.NewFromBuffer(original);
        var widths = Widths.Where(w => w <= probe.Width).ToList();
        if (widths.Count == 0) widths.Add(probe.Width);

        var variants = new List<EncodedVariant>();
        foreach (var width in widths)
        {
            using var thumb = Image.ThumbnailBuffer(original, width, height: 100_000, size: Enums.Size.Down).CopyMemory();
            variants.Add(new("avif", thumb.Width, thumb.Height, thumb.HeifsaveBuffer(q: 50, compression: Enums.ForeignHeifCompression.Av1, effort: 4, keep: Enums.ForeignKeep.None)));
            variants.Add(new("webp", thumb.Width, thumb.Height, thumb.WebpsaveBuffer(q: 75, effort: 4, keep: Enums.ForeignKeep.None)));
            variants.Add(hasAlpha
                ? new("png", thumb.Width, thumb.Height, thumb.PngsaveBuffer(compression: 8, keep: Enums.ForeignKeep.None))
                : new("jpeg", thumb.Width, thumb.Height, thumb.JpegsaveBuffer(q: 80, optimizeCoding: true, interlace: true, keep: Enums.ForeignKeep.None)));
        }

        using var tiny = Image.ThumbnailBuffer(original, 16, height: 100_000);
        var placeholder = "data:image/webp;base64," + Convert.ToBase64String(tiny.WebpsaveBuffer(q: 40, keep: Enums.ForeignKeep.None));
        return new ProcessedImage(variants, placeholder, AverageColour(original));
    }

    private static Image ToSrgb(Image image)
    {
        var srgb = image.Contains("icc-profile-data") ? image.IccTransform("srgb", intent: Enums.Intent.Perceptual) : image.Colourspace(Enums.Interpretation.Srgb);
        if (srgb.Format == Enums.BandFormat.Uchar) return srgb;
        using (srgb) return srgb.Cast(Enums.BandFormat.Uchar, shift: srgb.Format == Enums.BandFormat.Ushort);
    }

    private static string AverageColour(byte[] original)
    {
        using var thumb = Image.ThumbnailBuffer(original, 1, height: 1, size: Enums.Size.Force);
        using var flat = thumb.HasAlpha() ? thumb.Flatten(background: [255, 255, 255]) : thumb.Copy();
        var p = flat.Getpoint(0, 0);
        var (r, g, bl) = p.Length >= 3 ? (p[0], p[1], p[2]) : (p[0], p[0], p[0]);
        return $"#{(int)Math.Round(r):x2}{(int)Math.Round(g):x2}{(int)Math.Round(bl):x2}";
    }
}
