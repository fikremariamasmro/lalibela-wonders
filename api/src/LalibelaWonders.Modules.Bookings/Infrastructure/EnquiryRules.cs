using System.Text.RegularExpressions;
using LalibelaWonders.Modules.Bookings.Contracts;
using LalibelaWonders.Shared.Localization;

namespace LalibelaWonders.Modules.Bookings.Infrastructure;

/// <summary>What an enquiry must hold (docs/modules/bookings/domain-model.md#business-rules), shared by the public form and staff.</summary>
internal static partial class EnquiryRules
{
    public static readonly IReadOnlyList<string> Interests = ["history", "culture", "faith", "festivals", "trekking", "nature", "wildlife", "photography", "adventure", "people"];

    public static string? Blank(string? v) => string.IsNullOrWhiteSpace(v) ? null : v.Trim();

    public static Dictionary<string, string[]> Check(EnquiryRequest r, DateOnly today, bool consentNeeded)
    {
        var e = new Dictionary<string, string[]>();
        var name = Blank(r.Name);
        if (name is null) e["name"] = ["Your name, please."]; else if (name.Length > 120) e["name"] = ["At most 120 characters."];
        var email = Blank(r.Email);
        if (email is null || email.Length > 254 || !Email().IsMatch(email)) e["email"] = ["An email address we can answer, please."];
        var phone = Blank(r.Phone);
        if (phone is not null && (phone.Length > 20 || !Phone().IsMatch(phone))) e["phone"] = ["Digits, spaces and + only, at most 20."];
        var country = Blank(r.Country)?.ToUpperInvariant();
        if (country is not null && (country.Length != 2 || !country.All(char.IsAsciiLetterUpper))) e["country"] = ["Choose a country."];
        if (!Locales.IsLaunch(r.Locale)) e["locale"] = ["English, German or French."];
        if (r.StartDate is { } d && (d < today || d > today.AddYears(2))) e["startDate"] = ["A date from today, within two years."];
        if (r.Adults is < 1 or > 30) e["adults"] = ["1 to 30 adults."];
        if (r.Children is < 0 or > 20) e["children"] = ["0 to 20 children."];
        if (Blank(r.Message)?.Length > 2000) e["message"] = ["At most 2,000 characters."];
        if ((r.Interests ?? []).Any(i => !Interests.Contains(i))) e["interests"] = ["Unknown interest."];
        if ((r.Destinations ?? []).Count > 12) e["destinations"] = ["At most 12 places."];
        if (r.Days is < 1 or > 60) e["days"] = ["1 to 60 days."];
        if (r.Budget is not null && !TripChoices.Budgets.Contains(r.Budget)) e["budget"] = ["Choose a budget."];
        if (r.Comfort is not null && !TripChoices.Comforts.Contains(r.Comfort)) e["comfort"] = ["Choose a comfort level."];
        if (consentNeeded && !r.Consent) e["consent"] = ["Please agree that we contact you about your trip."];
        return e;
    }

    [GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$")]
    private static partial Regex Email();

    [GeneratedRegex(@"^\+?[0-9 ]{6,20}$")]
    private static partial Regex Phone();
}
