using LalibelaWonders.Modules.Media.Infrastructure;
using LalibelaWonders.TestSupport;
using NetVips;
using Xunit;

namespace LalibelaWonders.UnitTests.Media;

public sealed class ImageProcessorTests
{
    [Fact]
    public void Types_are_recognised_by_their_first_bytes()
    {
        Assert.Equal(ImageKind.Jpeg, ImageProcessor.Sniff(TestImages.Jpeg(300, 300)));
        Assert.Equal(ImageKind.Png, ImageProcessor.Sniff(TestImages.TransparentPng(300, 300)));
        Assert.Equal(ImageKind.Heic, ImageProcessor.Sniff(TestImages.HeicHeader()));
        Assert.Equal(ImageKind.Gif, ImageProcessor.Sniff(TestImages.Gif()));
        Assert.Equal(ImageKind.Svg, ImageProcessor.Sniff(TestImages.Svg()));
        Assert.Equal(ImageKind.Unknown, ImageProcessor.Sniff("just some text, named photo.jpg"u8));
        using var source = Image.NewFromBuffer(TestImages.Jpeg(300, 300));
        Assert.Equal(ImageKind.Webp, ImageProcessor.Sniff(source.WebpsaveBuffer()));
        Assert.Equal(ImageKind.Avif, ImageProcessor.Sniff(source.HeifsaveBuffer(compression: Enums.ForeignHeifCompression.Av1)));
    }

    [Fact]
    public void The_original_loses_its_gps_and_is_stored_upright()
    {
        var upload = TestImages.Jpeg(800, 600, orientation: 6);
        using (var before = Image.NewFromBuffer(upload))
        {
            Assert.True(before.Contains("exif-ifd3-GPSLatitude"), "The test image must carry GPS, or this test proves nothing.");
            Assert.Equal(6, (int)before.Get("orientation"));
        }

        var prepared = ImageProcessor.Prepare(upload);

        Assert.Equal((600, 800), (prepared.Width, prepared.Height)); // orientation 6: rotated a quarter turn
        Assert.Equal("image/jpeg", prepared.ContentType);
        using var stored = Image.NewFromBuffer(prepared.Bytes);
        Assert.False(stored.Contains("exif-data"));
        Assert.False(stored.Contains("exif-ifd3-GPSLatitude"));
        Assert.False(stored.Contains("xmp-data"));
        Assert.Equal((600, 800), (stored.Width, stored.Height));
    }

    [Fact]
    public void Transparent_images_stay_png()
    {
        var prepared = ImageProcessor.Prepare(TestImages.TransparentPng(400, 300));
        Assert.True(prepared.HasAlpha);
        Assert.Equal("image/png", prepared.ContentType);
        var processed = ImageProcessor.Process(prepared.Bytes, hasAlpha: true);
        Assert.Equal(["avif", "png", "webp"], processed.Variants.Select(v => v.Format).Distinct().Order());
    }

    [Theory]
    [InlineData(150, 900, "too small")]
    [InlineData(0, 0, "isn't an image")]
    public void Unusable_images_are_refused(int width, int height, string message)
    {
        var bytes = width == 0 ? [0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3, 4, 5] : TestImages.Jpeg(width, height);
        var refused = Assert.ThrowsAny<ImageRefusedException>(() => ImageProcessor.Prepare(bytes));
        Assert.Contains(message, refused.Message);
    }

    [Fact]
    public void Variants_never_upscale_and_cover_every_format()
    {
        var prepared = ImageProcessor.Prepare(TestImages.Jpeg(1000, 700));
        var processed = ImageProcessor.Process(prepared.Bytes, prepared.HasAlpha);
        Assert.Equal([320, 640, 960], processed.Variants.Select(v => v.Width).Distinct().Order());
        Assert.Equal(9, processed.Variants.Count);
        Assert.All(processed.Variants, v => Assert.Equal((int)Math.Round(v.Width * 0.7), v.Height, tolerance: 1));
        Assert.StartsWith("data:image/webp;base64,", processed.Placeholder);
        Assert.True(processed.Placeholder.Length < 2000);
        Assert.Matches("^#[0-9a-f]{6}$", processed.Color);

        var small = ImageProcessor.Process(ImageProcessor.Prepare(TestImages.Jpeg(250, 250)).Bytes, false);
        Assert.Equal([250], small.Variants.Select(v => v.Width).Distinct());
    }
}

public sealed class AssetRulesTests
{
    [Fact]
    public void Tags_are_lower_cased_de_duplicated_and_checked()
    {
        var (tags, problem) = AssetViews.Tags(["Lalibela", " timket ", "lalibela", "rock-churches"]);
        Assert.Null(problem);
        Assert.Equal(["lalibela", "timket", "rock-churches"], tags);
        Assert.NotNull(AssetViews.Tags(["two words"]).Problem);
        Assert.NotNull(AssetViews.Tags([.. Enumerable.Range(0, 21).Select(i => $"t{i}")]).Problem);
    }

    [Theory]
    [InlineData("../../etc/passwd", "passwd")]
    [InlineData("C:\\photos\\sunrise.jpg", "C:\\photos\\sunrise.jpg")]
    [InlineData("bad\u0000name\n.jpg", "badname.jpg")]
    [InlineData("", "image")]
    public void File_names_are_made_safe_to_show(string name, string expected) => Assert.Equal(expected, AssetViews.SafeName(name));
}
