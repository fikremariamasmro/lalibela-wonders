using LalibelaWonders.Modules.Catalog;
using LalibelaWonders.Modules.Catalog.Contracts;
using LalibelaWonders.Modules.Catalog.Infrastructure;
using LalibelaWonders.Modules.Catalog.Persistence.Entities;
using Xunit;

namespace LalibelaWonders.UnitTests.Catalog;

public sealed class SlugRulesTests
{
    [Theory]
    [InlineData("4-Day Lalibela: The Eighth Wonder", "4-day-lalibela-the-eighth-wonder")]
    [InlineData("Äthiopien für Entdecker", "aethiopien-fuer-entdecker")]
    [InlineData("Les églises de Lalibela", "les-eglises-de-lalibela")]
    [InlineData("Straße  --  nach Gondar!", "strasse-nach-gondar")]
    [InlineData("ጢምቀት", "page")]
    public void Folds_titles_into_addresses(string title, string slug) => Assert.Equal(slug, SlugRules.From(title));

    [Theory]
    [InlineData("lalibela", true)]
    [InlineData("simien-mountains", true)]
    [InlineData("Lalibela", false)]
    [InlineData("-lalibela", false)]
    [InlineData("lali--bela", false)]
    [InlineData("new", false)]
    [InlineData("", false)]
    public void Checks_addresses(string slug, bool ok) => Assert.Equal(ok, SlugRules.Problem(slug) is null);

    [Fact]
    public void Long_titles_leave_room_for_a_number() => Assert.True(SlugRules.From(new string('a', 200)).Length <= SlugRules.MaxLength - 4);
}

public sealed class PriceRulesTests
{
    private static PriceTierInput T(int min, int? max, int cents) => new(min, max, cents);

    [Fact]
    public void Accepts_the_default_bands_with_falling_prices() =>
        Assert.Null(PriceRules.Problem([T(1, 1, 300000), T(2, 2, 180000), T(3, 4, 150000), T(5, null, 115000)]));

    [Fact]
    public void Accepts_one_open_tier_and_none() { Assert.Null(PriceRules.Problem([T(1, null, 99000)])); Assert.Null(PriceRules.Problem([])); }

    [Theory]
    [InlineData("gap")]
    [InlineData("overlap")]
    [InlineData("rising")]
    [InlineData("closed")]
    [InlineData("not-from-one")]
    [InlineData("zero")]
    public void Refuses_bad_tiers(string kind)
    {
        PriceTierInput[] tiers = kind switch
        {
            "gap" => [T(1, 2, 200000), T(4, null, 150000)],
            "overlap" => [T(1, 3, 200000), T(3, null, 150000)],
            "rising" => [T(1, 1, 200000), T(2, null, 210000)],
            "closed" => [T(1, 1, 200000), T(2, 4, 150000)],
            "not-from-one" => [T(2, null, 150000)],
            _ => [T(1, null, 0)],
        };
        Assert.NotNull(PriceRules.Problem(tiers));
    }

    [Fact]
    public void The_from_price_is_the_cheapest_with_its_group_size()
    {
        var from = PriceRules.From([new PriceTier { MinTravellers = 1, PriceCents = 300000 }, new PriceTier { MinTravellers = 5, PriceCents = 115000 }]);
        Assert.Equal((115000, 5), from);
        Assert.Null(PriceRules.From([]));
    }
}

public sealed class FestivalDatesTests
{
    private static Festival Timket() => new() { Rule = FestivalRules.Ethiopian, EthiopianMonth = 5, EthiopianDay = 11, StartOffsetDays = -1, LengthDays = 3 };
    private static Festival Fasika() => new() { Rule = FestivalRules.Easter, EasterOffsetDays = 0, LengthDays = 1 };

    [Fact]
    public void Timket_runs_from_its_eve_for_three_days()
    {
        var o = FestivalDates.In(Timket(), 2027)!;
        Assert.Equal((new DateOnly(2027, 1, 18), new DateOnly(2027, 1, 20)), (o.Start, o.End));
        Assert.False(o.Overridden);
    }

    [Fact]
    public void Fasika_follows_easter() => Assert.Equal(new DateOnly(2027, 5, 2), FestivalDates.In(Fasika(), 2027)!.Start);

    [Fact]
    public void An_override_replaces_the_computed_dates()
    {
        var timket = Timket();
        timket.DateOverrides.Add(new FestivalDateOverride { GregorianYear = 2028, StartDate = new DateOnly(2028, 1, 19), EndDate = new DateOnly(2028, 1, 21), Note = "As announced" });
        var o = FestivalDates.In(timket, 2028)!;
        Assert.True(o.Overridden);
        Assert.Equal(new DateOnly(2028, 1, 19), o.Start);
        Assert.Equal(new DateOnly(2027, 1, 18), FestivalDates.In(timket, 2027)!.Start);
    }

    [Fact]
    public void Upcoming_skips_what_has_ended_and_lists_three()
    {
        var upcoming = FestivalDates.Upcoming(Timket(), new DateOnly(2027, 1, 21));
        Assert.Equal([2028, 2029, 2030], upcoming.Select(o => o.Year));
        Assert.Equal(2027, FestivalDates.Upcoming(Timket(), new DateOnly(2027, 1, 20))[0].Year);
    }

    [Fact]
    public void A_departure_must_overlap_the_festival()
    {
        Assert.True(FestivalDates.Overlaps(Timket(), new DateOnly(2027, 1, 15), 4));   // 15–18
        Assert.False(FestivalDates.Overlaps(Timket(), new DateOnly(2027, 1, 10), 4));  // 10–13
        Assert.True(FestivalDates.Overlaps(Timket(), new DateOnly(2026, 12, 30), 21)); // across the new year
    }

    [Theory]
    [InlineData("ethiopian", 13, 7, null, 0, 1)]
    [InlineData("ethiopian", 14, 1, null, 0, 1)]
    [InlineData("easter", null, null, 200, 0, 1)]
    [InlineData("ethiopian", 5, 11, null, 0, 15)]
    [InlineData("lunar", null, null, null, 0, 1)]
    public void Refuses_impossible_rules(string rule, int? month, int? day, int? easter, int offset, int length) =>
        Assert.NotNull(FestivalDates.RuleProblem(rule, month, day, easter, offset, length));
}

public sealed class TextRulesTests
{
    [Fact]
    public void Keeps_only_the_fields_a_row_has_trimmed_with_limits()
    {
        var errors = new Dictionary<string, string[]>();
        var texts = TextRules.Clean(new TextsInput { Title = "  Day one ", Description = " ", Question = "not a day field", Highlights = ["a"] }, TextRules.Day, "d.", errors);
        Assert.Equal("Day one", texts.Title);
        Assert.Null(texts.Description);
        Assert.Null(texts.Question);
        Assert.Null(texts.Highlights);
        Assert.Empty(errors);

        TextRules.Clean(new TextsInput { SeoTitle = new string('x', 71), Highlights = [.. Enumerable.Repeat("h", 21)] }, TextRules.Tour, "t.", errors);
        Assert.Contains("t.seoTitle", errors.Keys);
        Assert.Contains("t.highlights", errors.Keys);
    }

    [Fact]
    public void Audit_codes_are_unique_and_shaped_module_entity_verb()
    {
        var codes = new CatalogAuditCatalog().Actions.Select(a => a.Code).ToList();
        Assert.Equal(codes.Count, codes.Distinct().Count());
        Assert.All(codes, c => Assert.Matches("^catalog\\.[a-z_]+\\.[a-z_]+$", c));
        Assert.Equal(CatalogAuditActions.TourPublished, CatalogAuditActions.For(CatalogTypes.Tour, CatalogAuditActions.Verb.Published));
    }
}
