using System.Globalization;
using LalibelaWonders.Modules.Shop.Persistence.Entities;
using LalibelaWonders.Shared.Notifications;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.Extensions.Configuration;

namespace LalibelaWonders.Modules.Shop.Infrastructure;

/// <summary>Stages Shop's notifications in the same save as the change, with amounts and lines in the customer's language.</summary>
internal sealed class ShopNotifier(ShopStore store, IDataProtectionProvider protection, IStaffDirectory staff, IConfiguration configuration)
{
    private static CultureInfo Culture(string locale)
    {
        try { return CultureInfo.GetCultureInfo(locale switch { "de" => "de-DE", "fr" => "fr-FR", _ => "en-GB" }, predefinedOnly: true); }
        catch (CultureNotFoundException) { return CultureInfo.InvariantCulture; }
    }

    public static string Money(int cents, string locale) => $"US$ {(cents / 100m).ToString("N2", Culture(locale))}";

    /// <summary>"3 December 2026, 14:00" in the customer's language, Lalibela time.</summary>
    public static string When(DateTimeOffset at, string locale) =>
        at.ToOffset(TimeSpan.FromHours(3)).ToString(locale == "de" ? "d. MMMM yyyy, HH:mm" : "d MMMM yyyy, HH:mm", Culture(locale));

    public static string Lines(Order o) =>
        string.Join("\n", o.Lines.Select(l => $"- {l.Title}{(l.Option is null ? "" : $" ({l.Option})")} × {l.Quantity}: {Money(l.UnitCents * l.Quantity, o.Locale)}"));

    public static string Method(Order o) => (o.Method, o.Locale) switch
    {
        ("express", "de") => $"Express, {o.DaysMin}–{o.DaysMax} Werktage",
        ("express", "fr") => $"Express, {o.DaysMin} à {o.DaysMax} jours ouvrés",
        ("express", _) => $"Express, {o.DaysMin}–{o.DaysMax} working days",
        (_, "de") => $"Standard, {o.DaysMin}–{o.DaysMax} Werktage",
        (_, "fr") => $"Standard, {o.DaysMin} à {o.DaysMax} jours ouvrés",
        _ => $"Standard, {o.DaysMin}–{o.DaysMax} working days",
    };

    private string Base(string key) => configuration[key]?.TrimEnd('/') ?? "";
    private IDataProtector Tokens => protection.CreateProtector("shop.order-tracking");
    public string ProtectToken(string token) => Tokens.Protect(token);
    public string TrackLink(string locale, string token) => $"{Base("Shop:PublicUrl")}/{locale}/order/{token}";
    /// <summary>The order's tracking link, from its encrypted token.</summary>
    public string TrackLink(Order o) => TrackLink(o.Locale, Tokens.Unprotect(o.TrackingTokenProtected));
    public string ShopLink(string locale) => $"{Base("Shop:PublicUrl")}/{locale}";
    public string AdminLink(Order o) => $"{Base("Admin:PublicUrl")}/en/shop/orders/{o.Id}";
    public string WhatsApp => configuration["Business:WhatsApp"] ?? "+251 92 196 3678";

    public void Customer(Order o, string eventCode, Dictionary<string, string> fields)
    {
        fields.TryAdd("name", o.Name);
        fields.TryAdd("reference", o.Reference);
        fields.TryAdd("whatsapp", WhatsApp);
        NotificationRequests.Stage(store.Db, protection, eventCode, new NotificationRecipient(null, o.Email, o.Name), fields, o.Locale);
    }

    public async Task StaffAsync(string permission, string eventCode, Dictionary<string, string> fields, CancellationToken ct)
    {
        foreach (var userId in await staff.WithPermissionAsync(permission, ct))
            NotificationRequests.Stage(store.Db, protection, eventCode, new NotificationRecipient(userId, null, null), fields);
    }
}
