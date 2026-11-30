using System.Buffers.Binary;
using NetVips;

namespace LalibelaWonders.TestSupport;

/// <summary>Images made in the tests, so no photo is committed: a JPEG with a hand-built EXIF block
/// (orientation and GPS), a transparent PNG, and look-alikes of the types the API refuses.</summary>
public static class TestImages
{
    /// <summary>A colourful JPEG, optionally with EXIF carrying the orientation and a GPS latitude.</summary>
    public static byte[] Jpeg(int width, int height, int? orientation = null, int seed = 0)
    {
        using var image = Pattern(width, height, seed);
        var jpeg = image.JpegsaveBuffer(q: 90, keep: Enums.ForeignKeep.None);
        return orientation is { } o ? WithExif(jpeg, Exif(o)) : jpeg;
    }

    public static byte[] TransparentPng(int width, int height)
    {
        using var rgb = Pattern(width, height, 7);
        using var alpha = Image.Black(width, height) + 128;
        using var rgba = rgb.Bandjoin(alpha.Cast(Enums.BandFormat.Uchar));
        return rgba.PngsaveBuffer(keep: Enums.ForeignKeep.None);
    }

    /// <summary>The first bytes of an iPhone HEIC file: an ISO "ftyp" box with the heic brand.</summary>
    public static byte[] HeicHeader() => [0, 0, 0, 0x18, .. "ftypheic"u8, 0, 0, 0, 0, .. "mif1heic"u8, 0, 0, 0, 0, 0, 0];

    public static byte[] Gif() => [.. "GIF89a"u8, 1, 0, 1, 0, 0, 0, 0, 0x3B];

    public static byte[] Svg() => "<?xml version=\"1.0\"?><svg xmlns=\"http://www.w3.org/2000/svg\" width=\"400\" height=\"400\"/>"u8.ToArray();

    private static Image Pattern(int width, int height, int seed)
    {
        using var xy = Image.Xyz(width, height);
        using var x = xy[0];
        using var y = xy[1];
        using var r = (x * 255.0 / width).Cast(Enums.BandFormat.Uchar);
        using var g = (y * 255.0 / height).Cast(Enums.BandFormat.Uchar);
        using var b = (((x + y + seed * 37) % 256)).Cast(Enums.BandFormat.Uchar);
        return r.Bandjoin(g, b).Copy(interpretation: Enums.Interpretation.Srgb);
    }

    /// <summary>"Exif\0\0" and a little-endian TIFF: IFD0 with Orientation and a GPS pointer; a GPS IFD
    /// with GPSLatitudeRef "N" and GPSLatitude 12° 2' 0" (Lalibela).</summary>
    private static byte[] Exif(int orientation)
    {
        var tiff = new byte[92];
        var s = tiff.AsSpan();
        "II"u8.CopyTo(s);
        BinaryPrimitives.WriteUInt16LittleEndian(s[2..], 42);
        BinaryPrimitives.WriteUInt32LittleEndian(s[4..], 8);
        // IFD0 at 8: two entries, then the next-IFD offset 0. GPS IFD follows at 38.
        BinaryPrimitives.WriteUInt16LittleEndian(s[8..], 2);
        Entry(s[10..], 0x0112, 3, 1, (uint)orientation);
        Entry(s[22..], 0x8825, 4, 1, 38);
        // GPS IFD at 38: two entries; the latitude's three rationals live at 68.
        BinaryPrimitives.WriteUInt16LittleEndian(s[38..], 2);
        Entry(s[40..], 0x0001, 2, 2, 'N');
        Entry(s[52..], 0x0002, 5, 3, 68);
        uint[] rationals = [12, 1, 2, 1, 0, 1];
        for (var i = 0; i < rationals.Length; i++) BinaryPrimitives.WriteUInt32LittleEndian(s[(68 + i * 4)..], rationals[i]);
        return [.. "Exif\0\0"u8, .. tiff];
    }

    private static void Entry(Span<byte> at, ushort tag, ushort type, uint count, uint value)
    {
        BinaryPrimitives.WriteUInt16LittleEndian(at, tag);
        BinaryPrimitives.WriteUInt16LittleEndian(at[2..], type);
        BinaryPrimitives.WriteUInt32LittleEndian(at[4..], count);
        BinaryPrimitives.WriteUInt32LittleEndian(at[8..], value);
    }

    /// <summary>Inserts an APP1 (EXIF) segment right after the JPEG's start-of-image marker.</summary>
    private static byte[] WithExif(byte[] jpeg, byte[] exif)
    {
        var segment = new byte[4 + exif.Length];
        segment[0] = 0xFF;
        segment[1] = 0xE1;
        BinaryPrimitives.WriteUInt16BigEndian(segment.AsSpan(2), (ushort)(exif.Length + 2));
        exif.CopyTo(segment, 4);
        return [.. jpeg[..2], .. segment, .. jpeg[2..]];
    }
}
