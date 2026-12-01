using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using LalibelaWonders.Modules.Content.Contracts;
using LalibelaWonders.Modules.Content.Persistence.Entities;

namespace LalibelaWonders.Modules.Content.Infrastructure;

/// <summary>Page addresses (docs/modules/content/domain-model.md#slugs). Pages answer at <c>/{locale}/{slug}</c>.</summary>
internal static partial class SlugRules
{
    public const int MaxLength = 80;

    /// <summary>Words the sites use for their own routes.</summary>
    public static readonly IReadOnlySet<string> Reserved = new HashSet<string>(StringComparer.Ordinal)
        { "tours", "destinations", "festivals", "shop", "stories", "api", "search", "new", "edit", "sitemap", "preview", "page", "feed", "health" };

    public static string? Problem(string? slug)
    {
        if (string.IsNullOrEmpty(slug)) return "The address is missing.";
        if (slug.Length > MaxLength) return $"Addresses are at most {MaxLength} characters.";
        if (!Format().IsMatch(slug)) return "Addresses use only a-z, 0-9 and single hyphens, and start and end with a letter or digit.";
        if (Reserved.Contains(slug)) return $"\"{slug}\" is used by the site itself. Choose another address.";
        return null;
    }

    /// <summary>A slug from a title: accents folded (é→e, ä→ae, ß→ss), other characters dropped, words joined by hyphens.</summary>
    public static string From(string? text)
    {
        var folded = new StringBuilder();
        foreach (var c in (text ?? "").Trim().ToLowerInvariant())
            folded.Append(c switch { 'ä' => "ae", 'ö' => "oe", 'ü' => "ue", 'ß' => "ss", 'æ' => "ae", 'œ' => "oe", 'ø' => "o", 'å' => "a", _ => c.ToString() });
        var slug = new StringBuilder();
        var hyphen = false;
        foreach (var c in folded.ToString().Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark) continue;
            if (c is >= 'a' and <= 'z' or >= '0' and <= '9')
            {
                if (hyphen && slug.Length > 0) slug.Append('-');
                slug.Append(c);
                hyphen = false;
            }
            else hyphen = true;
        }
        var result = slug.ToString();
        if (result.Length > MaxLength - 4) result = result[..(MaxLength - 4)].TrimEnd('-');
        return result.Length == 0 ? "page" : result;
    }

    [GeneratedRegex("^[a-z0-9]+(-[a-z0-9]+)*$")]
    private static partial Regex Format();
}

/// <summary>Which text fields each kind of page has, their limits, and the clean-up of input.</summary>
internal static class TextRules
{
    public sealed record Field(string Name, int Max);

    public const int MaxFaqs = 30;
    public const int MaxLinks = 12;

    public static IReadOnlyList<Field> ForPage(string kind) =>
    [
        new("title", 120), new("summary", 300), new("body", 30_000), new("seoTitle", 70), new("seoDescription", 170),
        .. kind == PageKinds.Guide ? new[] { new Field("answer", 300) } : [],
    ];

    public static readonly IReadOnlyList<Field> Faq = [new("question", 200), new("answer", 2_000)];
    public static readonly IReadOnlyList<Field> Settings = [new("tagline", 160), new("hoursNote", 200)];

    public static string? Blank(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    public static Texts Clean(PageTextsInput? input, IReadOnlyList<Field> fields, string prefix, Dictionary<string, string[]> errors)
    {
        input ??= new PageTextsInput();
        string? One(string name, string? value)
        {
            var field = fields.FirstOrDefault(f => f.Name == name);
            if (field is null) return null;
            var v = Blank(value);
            if (v?.Length > field.Max) errors[$"{prefix}{name}"] = [$"At most {field.Max:N0} characters."];
            return v;
        }
        return new Texts
        {
            Title = One("title", input.Title), Summary = One("summary", input.Summary), Answer = One("answer", input.Answer), Body = One("body", input.Body),
            SeoTitle = One("seoTitle", input.SeoTitle), SeoDescription = One("seoDescription", input.SeoDescription),
            Question = One("question", input.Question), Tagline = One("tagline", input.Tagline), HoursNote = One("hoursNote", input.HoursNote),
        };
    }

    public static string StatusOf(Dictionary<string, Texts> translations, string locale) =>
        translations.GetValueOrDefault(locale)?.Status ?? TranslationStatus.Missing;

    /// <summary>A copy of the translations with one locale replaced; a locale left with nothing is dropped.</summary>
    public static Dictionary<string, Texts> With(Dictionary<string, Texts> translations, string locale, Texts texts)
    {
        var copy = new Dictionary<string, Texts>(translations);
        if (texts == new Texts()) copy.Remove(locale);
        else copy[locale] = texts;
        return copy;
    }

    /// <summary>Moves every reviewed locale back to draft: something was added that isn't translated yet.</summary>
    public static List<string> BackToDraft(Page page)
    {
        var moved = page.Translations.Where(kv => kv.Value.Status == TranslationStatus.Reviewed).Select(kv => kv.Key).ToList();
        if (moved.Count > 0)
            page.Translations = page.Translations.ToDictionary(kv => kv.Key, kv => moved.Contains(kv.Key) ? kv.Value with { Status = TranslationStatus.Draft } : kv.Value);
        return moved;
    }
}

/// <summary>Redirect paths and targets (docs/modules/content/domain-model.md#redirects).</summary>
internal static class RedirectRules
{
    public const int MaxFrom = 300;
    public const int MaxTo = 500;

    /// <summary>A path on the site, lower-cased and without a trailing slash; null with the problem when it isn't one.</summary>
    public static (string? Path, string? Problem) From(string? raw)
    {
        var path = TextRules.Blank(raw);
        if (path is null) return (null, "Write the old address, starting with /.");
        if (!path.StartsWith('/') || path.StartsWith("//", StringComparison.Ordinal)) return (null, "The old address is a path on the site, starting with / (like /about).");
        if (path.Contains('?') || path.Contains('#') || path.Any(char.IsWhiteSpace)) return (null, "Leave out ?, # and spaces: only the path is matched.");
        path = path.ToLowerInvariant();
        if (path.Length > 1) path = path.TrimEnd('/');
        if (path == "/") return (null, "The home page can't be redirected.");
        if (path.Length > MaxFrom) return (null, $"At most {MaxFrom} characters.");
        return (path, null);
    }

    /// <summary>A path on the same site, or an address on one of our sites (<paramref name="ownOrigins"/>).</summary>
    public static (string? To, bool External, string? Problem) To(string? raw, IReadOnlyCollection<string> ownOrigins)
    {
        var to = TextRules.Blank(raw);
        if (to is null) return (null, false, "Write where it goes.");
        if (to.Length > MaxTo) return (null, false, $"At most {MaxTo} characters.");
        if (to.Any(char.IsWhiteSpace)) return (null, false, "Leave out spaces.");
        if (to.StartsWith('/') && !to.StartsWith("//", StringComparison.Ordinal))
        {
            var path = to.ToLowerInvariant();
            if (path.Length > 1 && !path.Contains('?') && !path.Contains('#')) path = path.TrimEnd('/');
            return (path, false, null);
        }
        if (Uri.TryCreate(to, UriKind.Absolute, out var uri) && (uri.Scheme == Uri.UriSchemeHttps || uri.Scheme == Uri.UriSchemeHttp)
            && ownOrigins.Contains(uri.GetLeftPart(UriPartial.Authority).TrimEnd('/'), StringComparer.OrdinalIgnoreCase))
            return (to, true, null);
        return (null, false, "A redirect goes to a path on this site (/en/about-us) or to one of our own three sites.");
    }

    /// <summary>The path an unknown request is looked up by: lower case, no trailing slash, no query.</summary>
    public static string? Normalize(string? raw)
    {
        var (path, _) = From(raw?.Split('?', '#')[0]);
        return path;
    }
}

/// <summary>Site settings checks (docs/modules/content/domain-model.md#site-settings).</summary>
internal static partial class SettingsRules
{
    public static readonly IReadOnlyList<string> Days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

    /// <summary>Each network and the hosts its links may use.</summary>
    public static readonly IReadOnlyDictionary<string, string[]> Networks = new Dictionary<string, string[]>
    {
        ["facebook"] = ["facebook.com"], ["instagram"] = ["instagram.com"], ["tiktok"] = ["tiktok.com"], ["youtube"] = ["youtube.com", "youtu.be"],
        ["tripadvisor"] = ["tripadvisor.com", "tripadvisor.de", "tripadvisor.fr", "tripadvisor.co.uk"], ["x"] = ["x.com", "twitter.com"], ["linkedin"] = ["linkedin.com"],
    };

    public static bool IsPhone(string value) => Phone().IsMatch(value);
    public static bool IsEmail(string value) => value.Length <= 254 && Email().IsMatch(value);
    public static bool IsTime(string value) => Time().IsMatch(value);

    public static bool IsNetworkLink(string network, string url) =>
        Networks.TryGetValue(network, out var hosts) && Uri.TryCreate(url, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps
        && hosts.Any(h => uri.Host.Equals(h, StringComparison.OrdinalIgnoreCase) || uri.Host.EndsWith("." + h, StringComparison.OrdinalIgnoreCase));

    [GeneratedRegex(@"^\+[1-9][0-9]{6,14}$")]
    private static partial Regex Phone();

    [GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[a-zA-Z]{2,}$")]
    private static partial Regex Email();

    [GeneratedRegex("^([01][0-9]|2[0-3]):[0-5][0-9]$")]
    private static partial Regex Time();
}
