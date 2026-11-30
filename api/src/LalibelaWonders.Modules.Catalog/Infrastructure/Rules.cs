using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using LalibelaWonders.Modules.Catalog.Contracts;
using LalibelaWonders.Modules.Catalog.Persistence.Entities;
using LalibelaWonders.Shared.Calendar;

namespace LalibelaWonders.Modules.Catalog.Infrastructure;

/// <summary>Addresses (docs/modules/catalog/domain-model.md#slugs).</summary>
internal static partial class SlugRules
{
    public const int MaxLength = 80;

    /// <summary>Words the site uses for its own pages under /tours/, /destinations/, /festivals/.</summary>
    public static readonly IReadOnlySet<string> Reserved = new HashSet<string>(StringComparer.Ordinal)
        { "new", "edit", "search", "all", "page", "preview", "api", "feed", "sitemap" };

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
        {
            folded.Append(c switch
            {
                'ä' => "ae", 'ö' => "oe", 'ü' => "ue", 'ß' => "ss", 'æ' => "ae", 'œ' => "oe", 'ø' => "o", 'å' => "a", 'ł' => "l", 'đ' => "d", 'þ' => "th",
                _ => c.ToString(),
            });
        }
        var decomposed = folded.ToString().Normalize(NormalizationForm.FormD);
        var slug = new StringBuilder();
        var hyphen = false;
        foreach (var c in decomposed)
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

/// <summary>Which text fields each kind of row has, their limits, and when a locale is complete.</summary>
internal static class TextRules
{
    public sealed record Field(string Name, int Max, bool IsList = false);

    public const int MaxListItems = 20;
    public const int MaxListItem = 200;

    public static readonly IReadOnlyList<Field> Tour =
    [
        new("title", 120), new("summary", 300), new("body", 20_000), new("highlights", MaxListItem, true), new("includes", MaxListItem, true),
        new("excludes", MaxListItem, true), new("meetingPoint", 300), new("seoTitle", 70), new("seoDescription", 170),
    ];

    public static readonly IReadOnlyList<Field> Place =
        [new("name", 120), new("summary", 300), new("body", 20_000), new("highlights", MaxListItem, true), new("seoTitle", 70), new("seoDescription", 170)];

    public static readonly IReadOnlyList<Field> Day = [new("title", 120), new("description", 2_000)];
    public static readonly IReadOnlyList<Field> Faq = [new("question", 200), new("answer", 2_000)];
    public static readonly IReadOnlyList<Field> Attraction = [new("name", 120), new("description", 2_000)];
    public static readonly IReadOnlyList<Field> Note = [new("note", 300)];

    public static IReadOnlyList<Field> ForRecord(string type) => type == CatalogTypes.Tour ? Tour : Place;

    /// <summary>The allowed fields of the input, trimmed (blank becomes absent), with any problems keyed by <paramref name="prefix"/>.</summary>
    public static Texts Clean(TextsInput? input, IReadOnlyList<Field> fields, string prefix, Dictionary<string, string[]> errors)
    {
        input ??= new TextsInput();
        string? One(string name, string? value)
        {
            var field = fields.FirstOrDefault(f => f.Name == name);
            if (field is null) return null;
            var v = Blank(value);
            if (v?.Length > field.Max) errors[$"{prefix}{name}"] = [$"At most {field.Max:N0} characters."];
            return v;
        }
        List<string>? Many(string name, IReadOnlyList<string>? values)
        {
            var field = fields.FirstOrDefault(f => f.Name == name);
            if (field is null || values is null) return null;
            var items = values.Select(Blank).OfType<string>().ToList();
            if (items.Count > MaxListItems) errors[$"{prefix}{name}"] = [$"At most {MaxListItems} items."];
            else if (items.Any(i => i.Length > field.Max)) errors[$"{prefix}{name}"] = [$"Each item is at most {field.Max} characters."];
            return items.Count == 0 ? null : items;
        }
        return new Texts
        {
            Title = One("title", input.Title), Name = One("name", input.Name), Summary = One("summary", input.Summary), Body = One("body", input.Body),
            Highlights = Many("highlights", input.Highlights), Includes = Many("includes", input.Includes), Excludes = Many("excludes", input.Excludes),
            MeetingPoint = One("meetingPoint", input.MeetingPoint), SeoTitle = One("seoTitle", input.SeoTitle), SeoDescription = One("seoDescription", input.SeoDescription),
            Description = One("description", input.Description), Question = One("question", input.Question), Answer = One("answer", input.Answer),
            Note = One("note", input.Note),
        };
    }

    public static Texts? In(Dictionary<string, Texts> translations, string locale) => translations.GetValueOrDefault(locale);

    public static string StatusOf(Dictionary<string, Texts> translations, string locale) =>
        translations.GetValueOrDefault(locale)?.Status ?? TranslationStatus.Missing;

    public static bool IsReviewed(ICatalogRecord record, string locale) => StatusOf(record.Translations, locale) == TranslationStatus.Reviewed;

    public static string? Blank(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}

/// <summary>Per-person prices by group size (docs/modules/catalog/domain-model.md#prices).</summary>
internal static class PriceRules
{
    public const int MaxTiers = 10;
    public const int MaxPriceCents = 10_000_000;

    /// <summary>The bands a tour starts from when it first gets prices.</summary>
    public static readonly IReadOnlyList<(int Min, int? Max)> DefaultBands = [(1, 1), (2, 2), (3, 4), (5, null)];

    public static string? Problem(IReadOnlyList<PriceTierInput> tiers)
    {
        if (tiers.Count == 0) return null;
        if (tiers.Count > MaxTiers) return $"At most {MaxTiers} price levels.";
        var sorted = tiers.OrderBy(t => t.MinTravellers).ToList();
        if (sorted[0].MinTravellers != 1) return "The first price level starts at 1 traveller.";
        for (var i = 0; i < sorted.Count; i++)
        {
            var t = sorted[i];
            var last = i == sorted.Count - 1;
            if (t.PriceCents is <= 0 or > MaxPriceCents) return "Each price is more than 0 and at most $100,000 per person.";
            if (last && t.MaxTravellers is not null) return "The last price level is open-ended (\"and more\").";
            if (!last && t.MaxTravellers is null) return "Only the last price level is open-ended.";
            if (t.MaxTravellers < t.MinTravellers) return "A price level's largest group is at least its smallest.";
            if (!last && sorted[i + 1].MinTravellers != t.MaxTravellers + 1)
                return $"Price levels must follow on without gaps or overlaps: after {t.MaxTravellers} comes {t.MaxTravellers + 1}.";
            if (i > 0 && t.PriceCents > sorted[i - 1].PriceCents) return "The price per person can't go up as the group grows.";
        }
        return null;
    }

    /// <summary>The cheapest price per person and the smallest group it applies to: "from $1,150 for 5 or more".</summary>
    public static (int Cents, int MinTravellers)? From(IEnumerable<PriceTier> tiers)
    {
        var cheapest = tiers.OrderBy(t => t.PriceCents).ThenBy(t => t.MinTravellers).FirstOrDefault();
        return cheapest is null ? null : (cheapest.PriceCents, cheapest.MinTravellers);
    }
}

/// <summary>A festival's Gregorian dates in a year, from its rule (ADR 0015) or that year's override.</summary>
internal static class FestivalDates
{
    public sealed record Occurrence(int Year, DateOnly Start, DateOnly End, bool Overridden, string? Note);

    public static string? RuleProblem(string? rule, int? month, int? day, int? easterOffset, int startOffset, int length)
    {
        if (rule == FestivalRules.Ethiopian)
        {
            if (month is not (>= 1 and <= 13) || day is not (>= 1 and <= 30) || (month == 13 && day > 6))
                return "Choose an Ethiopian month (1 to 13) and a day that exists in it.";
        }
        else if (rule == FestivalRules.Easter)
        {
            if (easterOffset is not (>= -100 and <= 100)) return "Days from Easter are between -100 and 100.";
        }
        else return "The date rule is ethiopian or easter.";
        if (startOffset is < -14 or > 14) return "The first day is at most 14 days before or after the rule's date.";
        if (length is < 1 or > 14) return "A festival lasts 1 to 14 days.";
        return null;
    }

    /// <summary>The rule's date in the year, before the start offset; null when the date doesn't occur (Pagume 6).</summary>
    public static DateOnly? RuleDate(Festival f, int year) => f.Rule switch
    {
        FestivalRules.Ethiopian => EthiopianCalendar.InGregorianYear(year, f.EthiopianMonth ?? 1, f.EthiopianDay ?? 1),
        FestivalRules.Easter => OrthodoxEaster.InYear(year).AddDays(f.EasterOffsetDays ?? 0),
        _ => null,
    };

    public static Occurrence? Computed(Festival f, int year) =>
        RuleDate(f, year) is { } date ? new Occurrence(year, date.AddDays(f.StartOffsetDays), date.AddDays(f.StartOffsetDays + f.LengthDays - 1), false, null) : null;

    public static Occurrence? In(Festival f, int year) =>
        f.DateOverrides.FirstOrDefault(o => o.GregorianYear == year) is { } o
            ? new Occurrence(year, o.StartDate, o.EndDate, true, o.Note)
            : Computed(f, year);

    /// <summary>Occurrences that haven't ended by <paramref name="today"/>, through the next <paramref name="years"/> years.</summary>
    public static List<Occurrence> Upcoming(Festival f, DateOnly today, int years = 3) =>
        [.. Enumerable.Range(today.Year, years + 1).Select(y => In(f, y)).OfType<Occurrence>().Where(o => o.End >= today).Take(years)];

    /// <summary>Whether a departure from <paramref name="start"/> lasting <paramref name="days"/> overlaps the festival that year.</summary>
    public static bool Overlaps(Festival f, DateOnly start, int days)
    {
        var end = start.AddDays(days - 1);
        return new[] { start.Year - 1, start.Year, end.Year }.Distinct()
            .Select(y => In(f, y)).OfType<Occurrence>().Any(o => o.Start <= end && o.End >= start);
    }
}
