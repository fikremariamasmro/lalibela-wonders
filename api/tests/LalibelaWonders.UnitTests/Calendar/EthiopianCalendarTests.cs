using System.Text.Json;
using LalibelaWonders.Shared.Calendar;
using Xunit;

namespace LalibelaWonders.UnitTests.Calendar;

/// <summary>ADR 0015: the same table as packages/ethiopian-calendar's tests, so the two implementations agree.</summary>
public sealed class EthiopianCalendarTests
{
    private static readonly JsonElement Vectors = JsonDocument.Parse(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "Calendar", "vectors.json"))).RootElement;

    public static TheoryData<string, string> Dates()
    {
        var data = new TheoryData<string, string>();
        foreach (var row in Vectors.GetProperty("dates").EnumerateArray()) data.Add(row.GetProperty("ethiopian").GetString()!, row.GetProperty("gregorian").GetString()!);
        return data;
    }

    public static TheoryData<int, string> Easters()
    {
        var data = new TheoryData<int, string>();
        foreach (var row in Vectors.GetProperty("easter").EnumerateObject()) data.Add(int.Parse(row.Name, System.Globalization.CultureInfo.InvariantCulture), row.Value.GetString()!);
        return data;
    }

    [Theory]
    [MemberData(nameof(Dates))]
    public void Converts_both_ways(string ethiopian, string gregorian)
    {
        var parts = ethiopian.Split('-').Select(int.Parse).ToArray();
        var date = new EthiopianDate(parts[0], parts[1], parts[2]);
        Assert.Equal(DateOnly.Parse(gregorian, System.Globalization.CultureInfo.InvariantCulture), EthiopianCalendar.ToGregorian(date));
        Assert.Equal(date, EthiopianCalendar.FromGregorian(DateOnly.Parse(gregorian, System.Globalization.CultureInfo.InvariantCulture)));
    }

    [Theory]
    [MemberData(nameof(Easters))]
    public void Knows_orthodox_easter(int year, string date) =>
        Assert.Equal(DateOnly.Parse(date, System.Globalization.CultureInfo.InvariantCulture), OrthodoxEaster.InYear(year));

    [Fact]
    public void The_table_covers_2020_to_2040() => Assert.Equal(21, Easters().Count);

    [Fact]
    public void Round_trips_every_day_for_three_centuries()
    {
        for (var d = new DateOnly(1900, 1, 1); d < new DateOnly(2200, 1, 1); d = d.AddDays(1))
            Assert.Equal(d, EthiopianCalendar.ToGregorian(EthiopianCalendar.FromGregorian(d)));
    }

    [Fact]
    public void Pagume_6_exists_only_in_leap_years()
    {
        Assert.True(EthiopianCalendar.IsValid(2015, 13, 6));
        Assert.False(EthiopianCalendar.IsValid(2016, 13, 6));
        Assert.Null(EthiopianCalendar.InGregorianYear(2024, 13, 6)); // 2016 EC isn't a leap year
        Assert.Equal(new DateOnly(2023, 9, 11), EthiopianCalendar.InGregorianYear(2023, 13, 6));
        Assert.Throws<ArgumentOutOfRangeException>(() => EthiopianCalendar.ToGregorian(new EthiopianDate(2016, 13, 6)));
    }

    [Fact]
    public void Finds_the_occurrence_in_a_gregorian_year()
    {
        Assert.Equal(new DateOnly(2027, 1, 19), EthiopianCalendar.InGregorianYear(2027, 5, 11)); // Timket
        Assert.Equal(new DateOnly(2027, 9, 28), EthiopianCalendar.InGregorianYear(2027, 1, 17)); // Meskel: 28th after a Pagume 6
        Assert.Equal(new DateOnly(2026, 9, 27), EthiopianCalendar.InGregorianYear(2026, 1, 17));
        Assert.Equal(new DateOnly(2026, 11, 30), EthiopianCalendar.InGregorianYear(2026, 3, 21)); // Hidar Tsion
    }
}
