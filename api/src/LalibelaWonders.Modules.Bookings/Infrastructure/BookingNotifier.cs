using System.Globalization;
using LalibelaWonders.Modules.Bookings.Persistence.Entities;
using LalibelaWonders.Shared.Notifications;
using LalibelaWonders.Shared.Payments;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.Extensions.Configuration;

namespace LalibelaWonders.Modules.Bookings.Infrastructure;

/// <summary>Stages Bookings' notifications in the same save as the change, with amounts, dates and party in the traveller's language.</summary>
internal sealed class BookingNotifier(BookingStore store, IDataProtectionProvider protection, IStaffDirectory staff, IConfiguration configuration)
{
    private static readonly Dictionary<string, (string Adult, string Adults, string Child, string Children, string And)> Party = new()
    {
        ["en"] = ("adult", "adults", "child", "children", "and"),
        ["de"] = ("Erwachsener", "Erwachsene", "Kind", "Kinder", "und"),
        ["fr"] = ("adulte", "adultes", "enfant", "enfants", "et"),
    };

    /// <summary>"US$ 1,150.00" in English, "US$ 1.150,00" in German, "US$ 1 150,00" in French.</summary>
    public static string Money(int cents, string locale) => $"US$ {(cents / 100m).ToString("N2", Culture(locale))}";
    /// <summary>The traveller's language's way of writing numbers and dates; the invariant culture where the host has no ICU data.</summary>
    private static CultureInfo Culture(string locale)
    {
        try { return CultureInfo.GetCultureInfo(locale switch { "de" => "de-DE", "fr" => "fr-FR", _ => "en-GB" }, predefinedOnly: true); }
        catch (CultureNotFoundException) { return CultureInfo.InvariantCulture; }
    }
    /// <summary>11. März 2027, 11 mars 2027, 11 March 2027.</summary>
    public static string Date(DateOnly? day, string locale) => day is { } d ? d.ToString(locale == "de" ? "d. MMMM yyyy" : "d MMMM yyyy", Culture(locale)) : "—";

    public static string PartyText(Booking b, string locale)
    {
        var w = Party.GetValueOrDefault(locale, Party["en"]);
        var adults = $"{b.Adults} {(b.Adults == 1 ? w.Adult : w.Adults)}";
        return b.Children == 0 ? adults : $"{adults} {w.And} {b.Children} {(b.Children == 1 ? w.Child : w.Children)}";
    }

    public static string Dates(Booking b, string locale) =>
        b.StartDate is null ? locale switch { "de" => "Daten noch offen", "fr" => "dates à définir", _ => "dates to be agreed" }
        : b.EndDate is { } end && end != b.StartDate ? $"{Date(b.StartDate, locale)} – {Date(end, locale)}" : Date(b.StartDate, locale);

    public static string TourText(Booking b, string locale) =>
        b.TourTitle ?? (b.Days is { } days
            ? locale switch { "de" => $"Ihre {days}-tägige Reise durch Äthiopien", "fr" => $"votre voyage de {days} jours en Éthiopie", _ => $"your {days}-day trip through Ethiopia" }
            : locale switch { "de" => "Ihre Reise nach Äthiopien", "fr" => "votre voyage en Éthiopie", _ => "your trip to Ethiopia" });

    public string WhatsApp => configuration["Business:WhatsApp"] ?? "+251 92 196 3678";
    /// <summary>The traveller's personal review page on the tours site.</summary>
    public string ReviewLink(string locale, string token) => $"{configuration["Web:PublicUrl"]?.TrimEnd('/')}/{locale}/review/{token}";
    public string AdminReviews => $"{configuration["Admin:PublicUrl"]?.TrimEnd('/')}/en/travel/reviews";
    public string AdminLink(Booking b, string? tab = null) => $"{configuration["Admin:PublicUrl"]?.TrimEnd('/')}/en/travel/bookings/{b.Id}{(tab is null ? "" : $"?tab={tab}")}";

    public void Traveller(Booking b, string eventCode, Dictionary<string, string> fields)
    {
        fields.TryAdd("name", b.Name);
        fields.TryAdd("reference", b.Reference);
        fields.TryAdd("whatsapp", WhatsApp);
        NotificationRequests.Stage(store.Db, protection, eventCode, new NotificationRecipient(null, b.Email, b.Name), fields, b.Locale);
    }

    public async Task StaffAsync(string permission, string eventCode, Dictionary<string, string> fields, CancellationToken ct)
    {
        foreach (var userId in await staff.WithPermissionAsync(permission, ct))
            NotificationRequests.Stage(store.Db, protection, eventCode, new NotificationRecipient(userId, null, null), fields);
    }

    /// <summary>The site's payment instructions as email lines, with the booking's reference to quote.</summary>
    public static string Instructions(PaymentInstructionsText? x, Booking b) =>
        x?.AsText(b.Locale, b.Reference) ?? "";
}
