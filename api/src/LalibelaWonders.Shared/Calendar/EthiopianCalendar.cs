namespace LalibelaWonders.Shared.Calendar;

/// <summary>A date in the Ethiopian (Amete Mihret) calendar: twelve months of 30 days, then
/// Pagume with 5 days, or 6 in a year before a Gregorian leap year (year % 4 == 3).</summary>
public readonly record struct EthiopianDate(int Year, int Month, int Day)
{
    public override string ToString() => $"{Year:D4}-{Month:D2}-{Day:D2}";
}

/// <summary>Ethiopian ↔ Gregorian through the Julian Day Number (ADR 0015). No dependency: the
/// arithmetic is short and is checked against packages/ethiopian-calendar/vectors.json, which the
/// TypeScript implementation is tested against too.</summary>
public static class EthiopianCalendar
{
    /// <summary>The Julian Day Number of Meskerem 1, year 1 (Amete Mihret epoch).</summary>
    private const int Epoch = 1724221;

    public static bool IsLeapYear(int year) => year % 4 == 3;

    public static int DaysInMonth(int year, int month) => month switch
    {
        >= 1 and <= 12 => 30,
        13 => IsLeapYear(year) ? 6 : 5,
        _ => throw new ArgumentOutOfRangeException(nameof(month), "Ethiopian months are 1 to 13."),
    };

    public static bool IsValid(int year, int month, int day) =>
        year is >= 1 and <= 9999 && month is >= 1 and <= 13 && day >= 1 && day <= DaysInMonth(year, month);

    public static DateOnly ToGregorian(EthiopianDate date)
    {
        if (!IsValid(date.Year, date.Month, date.Day)) throw new ArgumentOutOfRangeException(nameof(date), $"{date} isn't a date in the Ethiopian calendar.");
        var jdn = Epoch + 365 * (date.Year - 1) + date.Year / 4 + 30 * (date.Month - 1) + date.Day - 1;
        return FromJulianDayNumber(jdn);
    }

    public static EthiopianDate FromGregorian(DateOnly date)
    {
        // Four-year cycles counted from year 0, so each ends on its leap year (year % 4 == 3).
        var days = JulianDayNumber(date) - (Epoch - 365);
        if (days < 365) throw new ArgumentOutOfRangeException(nameof(date), "Dates before the Amete Mihret epoch aren't supported.");
        var r = days % 1461;
        var n = r % 365 + 365 * (r / 1460);
        var year = 4 * (days / 1461) + r / 365 - r / 1460;
        return new EthiopianDate(year, n / 30 + 1, n % 30 + 1);
    }

    /// <summary>The Gregorian date of an Ethiopian month and day that falls in the given Gregorian year.
    /// Every Ethiopian date falls once in each Gregorian year (an Ethiopian year spans two), except
    /// Pagume 6, which exists only in some.</summary>
    public static DateOnly? InGregorianYear(int gregorianYear, int month, int day)
    {
        foreach (var ethiopianYear in new[] { gregorianYear - 8, gregorianYear - 7 })
        {
            if (!IsValid(ethiopianYear, month, day)) continue;
            var date = ToGregorian(new EthiopianDate(ethiopianYear, month, day));
            if (date.Year == gregorianYear) return date;
        }
        return null;
    }

    /// <summary>Days since noon, 1 January 4713 BCE (Julian), for a Gregorian date.</summary>
    public static int JulianDayNumber(DateOnly date) => date.DayNumber + 1721426;

    public static DateOnly FromJulianDayNumber(int jdn) => DateOnly.FromDayNumber(jdn - 1721426);
}

/// <summary>Orthodox Easter (Fasika): the Julian computus, as a Gregorian date.</summary>
public static class OrthodoxEaster
{
    public static DateOnly InYear(int year)
    {
        if (year is < 1583 or > 9999) throw new ArgumentOutOfRangeException(nameof(year), "Years from 1583 (the Gregorian calendar) onwards.");
        var a = year % 4;
        var b = year % 7;
        var c = year % 19;
        var d = (19 * c + 15) % 30;
        var e = (2 * a + 4 * b - d + 34) % 7;
        var month = (d + e + 114) / 31;
        var day = (d + e + 114) % 31 + 1;
        return FromJulian(year, month, day);
    }

    /// <summary>A date in the Julian calendar, as the Gregorian date of the same day.</summary>
    public static DateOnly FromJulian(int year, int month, int day)
    {
        var a = (14 - month) / 12;
        var y = year + 4800 - a;
        var m = month + 12 * a - 3;
        var jdn = day + (153 * m + 2) / 5 + 365 * y + y / 4 - 32083;
        return EthiopianCalendar.FromJulianDayNumber(jdn);
    }
}
