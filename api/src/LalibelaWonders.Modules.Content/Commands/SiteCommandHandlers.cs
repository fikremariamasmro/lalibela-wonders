using System.Globalization;
using LalibelaWonders.Modules.Content.Contracts;
using LalibelaWonders.Modules.Content.Infrastructure;
using LalibelaWonders.Modules.Content.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Catalog;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Localization;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace LalibelaWonders.Modules.Content.Commands;

/// <summary>A site's settings and its redirects (docs/modules/content/workflows.md#site-settings).</summary>
internal sealed class SiteCommandHandlers(ContentStore store, ICatalogLookup catalog, IConfiguration configuration)
{
    public async Task<IResult> SaveSettingsAsync(Caller caller, string site, SettingsRequest request, CancellationToken ct)
    {
        if (!caller.HasPermission(ContentPermissionCodes.SettingsManage)) return ApiResults.Forbidden();
        if (!ContentSites.IsSite(site)) return ApiResults.NotFound("That site doesn't exist.");
        var settings = await store.Db.SiteSettings.FirstOrDefaultAsync(s => s.Site == site, ct);
        if (settings is null) return ApiResults.NotFound("That site has no settings yet.");
        if (!uint.TryParse(request.Version, NumberStyles.None, CultureInfo.InvariantCulture, out var version)) return ApiResults.Validation("The version is missing.");
        if (version != settings.Version) return ApiResults.Conflict("Someone else changed these settings. Reload them and make your change again.");

        var errors = new Dictionary<string, string[]>();
        string? Text(string field, string? value, int max)
        {
            var v = TextRules.Blank(value);
            if (v?.Length > max) errors[field] = [$"At most {max} characters."];
            return v;
        }
        var phone = TextRules.Blank(request.Phone)?.Replace(" ", "", StringComparison.Ordinal);
        var whatsapp = TextRules.Blank(request.WhatsApp)?.Replace(" ", "", StringComparison.Ordinal);
        if (phone is not null && !SettingsRules.IsPhone(phone)) errors["phone"] = ["Write it with the country code, like +251921963678."];
        if (whatsapp is not null && !SettingsRules.IsPhone(whatsapp)) errors["whatsApp"] = ["Write it with the country code, like +251921963678."];
        var email = TextRules.Blank(request.Email);
        if (email is not null && !SettingsRules.IsEmail(email)) errors["email"] = ["That isn't an email address."];
        var country = TextRules.Blank(request.Country)?.ToUpperInvariant();
        if (country is not null && (country.Length != 2 || !country.All(char.IsAsciiLetterUpper))) errors["country"] = ["The two-letter country code, like ET."];
        if (request.Latitude is < -90 or > 90) errors["latitude"] = ["Between -90 and 90."];
        if (request.Longitude is < -180 or > 180) errors["longitude"] = ["Between -180 and 180."];
        if ((request.Latitude is null) != (request.Longitude is null)) errors["latitude"] = ["Give both latitude and longitude, or neither."];

        var hours = new Dictionary<string, DayHours>();
        foreach (var (day, h) in request.OpeningHours ?? [])
        {
            if (!SettingsRules.Days.Contains(day)) { errors[$"openingHours.{day}"] = ["The days are mon to sun."]; continue; }
            if (!SettingsRules.IsTime(h.Opens) || !SettingsRules.IsTime(h.Closes) || string.CompareOrdinal(h.Opens, h.Closes) >= 0)
                errors[$"openingHours.{day}"] = ["Opening and closing as HH:MM, closing after opening."];
            else hours[day] = h;
        }
        var social = new Dictionary<string, string>();
        foreach (var (network, raw) in request.Social ?? [])
        {
            var url = TextRules.Blank(raw);
            if (url is null) continue;
            if (!SettingsRules.Networks.ContainsKey(network)) errors[$"social.{network}"] = [$"The networks are {string.Join(", ", SettingsRules.Networks.Keys)}."];
            else if (url.Length > 300 || !SettingsRules.IsNetworkLink(network, url)) errors[$"social.{network}"] = [$"An https:// link on {SettingsRules.Networks[network][0]}."];
            else social[network] = url;
        }
        var translations = new Dictionary<string, Texts>();
        foreach (var (locale, t) in request.Texts ?? [])
        {
            if (!Locales.IsLaunch(locale)) { errors[$"texts.{locale}"] = ["Unknown language."]; continue; }
            var texts = TextRules.Clean(new PageTextsInput { Tagline = t.Tagline, HoursNote = t.HoursNote }, TextRules.Settings, $"texts.{locale}.", errors);
            if (texts != new Texts()) translations[locale] = texts;
        }

        var before = ContentViews.Settings(settings);
        settings.BusinessName = Text("businessName", request.BusinessName, 120);
        settings.LegalName = Text("legalName", request.LegalName, 160);
        settings.Street = Text("street", request.Street, 160);
        settings.Town = Text("town", request.Town, 80);
        settings.Region = Text("region", request.Region, 80);
        settings.PostalCode = Text("postalCode", request.PostalCode, 20);
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);
        settings.Phone = phone;
        settings.WhatsApp = whatsapp;
        settings.Email = email;
        settings.Country = country;
        settings.Latitude = request.Latitude;
        settings.Longitude = request.Longitude;
        settings.OpeningHours = hours;
        settings.Social = social;
        settings.Translations = translations;
        settings.UpdatedAtUtc = store.Now;

        var after = ContentViews.Settings(settings);
        var changed = typeof(SettingsDto).GetProperties()
            .Where(p => p.Name is not (nameof(SettingsDto.Version) or nameof(SettingsDto.UpdatedAtUtc)))
            .Where(p => AuditEntries.Details(p.GetValue(before) ?? "") != AuditEntries.Details(p.GetValue(after) ?? ""))
            .Select(p => char.ToLowerInvariant(p.Name[0]) + p.Name[1..]).ToList();
        store.Db.Audit(caller.UserId, ContentAuditActions.SettingsChanged, "content_site_settings", site, AuditEntries.Details(new { site, changed }));
        store.SettingsChanged(site);
        try
        {
            await store.Db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return ApiResults.Conflict("Someone else changed these settings. Reload them and make your change again.");
        }
        store.Db.ChangeTracker.Clear();
        var fresh = await store.Db.SiteSettings.AsNoTracking().FirstAsync(s => s.Site == site, ct);
        return ApiResults.Ok(ContentViews.Settings(fresh), "Saved. The site shows the new details in a moment.");
    }

    public async Task<IResult> CreateRedirectAsync(Caller caller, RedirectRequest request, CancellationToken ct) =>
        await SaveRedirectAsync(caller, null, request, ct);

    public async Task<IResult> UpdateRedirectAsync(Caller caller, Guid id, RedirectRequest request, CancellationToken ct) =>
        await SaveRedirectAsync(caller, id, request, ct);

    public async Task<IResult> DeleteRedirectAsync(Caller caller, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(ContentPermissionCodes.RedirectsManage)) return ApiResults.Forbidden();
        var redirect = await store.Db.Redirects.FirstOrDefaultAsync(r => r.Id == id, ct);
        if (redirect is null) return ApiResults.NotFound("That redirect doesn't exist.");
        store.Db.Redirects.Remove(redirect);
        store.Db.Audit(caller.UserId, ContentAuditActions.RedirectDeleted, "content_redirect", id.ToString(),
            AuditEntries.Details(new { redirect.Site, from = redirect.FromPath, to = redirect.To }));
        store.RedirectsChanged(redirect.Site);
        await store.Db.SaveChangesAsync(ct);
        return ApiResults.Ok(new { id }, "Removed. The old address shows the site's not-found page again.");
    }

    /// <summary>Adds or changes a redirect: valid paths, our own sites only, no chains (docs/modules/content/domain-model.md#redirects).</summary>
    private async Task<IResult> SaveRedirectAsync(Caller caller, Guid? id, RedirectRequest request, CancellationToken ct)
    {
        if (!caller.HasPermission(ContentPermissionCodes.RedirectsManage)) return ApiResults.Forbidden();
        var db = store.Db;
        Redirect? existing = null;
        if (id is { } rid)
        {
            existing = await db.Redirects.FirstOrDefaultAsync(r => r.Id == rid, ct);
            if (existing is null) return ApiResults.NotFound("That redirect doesn't exist.");
            if (!uint.TryParse(request.Version, NumberStyles.None, CultureInfo.InvariantCulture, out var v)) return ApiResults.Validation("The version is missing.");
            if (v != existing.Version) return ApiResults.Conflict("Someone else changed this redirect. Reload and try again.");
        }
        var site = existing?.Site ?? request.Site;
        var errors = new Dictionary<string, string[]>();
        if (!ContentSites.IsSite(site)) errors["site"] = ["The site is travel, shop or news."];
        var (from, fromProblem) = existing is not null ? (existing.FromPath, null) : RedirectRules.From(request.From);
        if (fromProblem is not null) errors["from"] = [fromProblem];
        // Our three public sites: the API's allowed origins without the admin's own address.
        var admin = configuration["Admin:PublicUrl"]?.TrimEnd('/');
        var origins = (configuration.GetSection("AllowedOrigins").Get<string[]>() ?? []).Select(o => o.TrimEnd('/'))
            .Where(o => !string.Equals(o, admin, StringComparison.OrdinalIgnoreCase)).ToList();
        var (to, external, toProblem) = RedirectRules.To(request.To, origins);
        if (toProblem is not null) errors["to"] = [toProblem];
        var status = request.StatusCode ?? 301;
        if (status is not (301 or 302)) errors["statusCode"] = ["301 (moved for good) or 302 (for now)."];
        var note = TextRules.Blank(request.Note);
        if (note?.Length > 200) errors["note"] = ["At most 200 characters."];
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);
        if (to == from) return ApiResults.Validation("It would send the address to itself.", new Dictionary<string, string[]> { ["to"] = ["It would send the address to itself."] });

        if (existing is null)
        {
            if (await db.Redirects.AnyAsync(r => r.Site == site && r.FromPath == from, ct))
                return ApiResults.Conflict($"{from} already redirects. Change that redirect instead.");
            if (await LiveAsync(site!, from!, ct) is { } live)
                return ApiResults.Validation(live, new Dictionary<string, string[]> { ["from"] = [live] });
        }
        if (!external && await db.Redirects.AnyAsync(r => r.Site == site && r.FromPath == to && r.Id != id, ct))
            return ApiResults.Validation($"{to} redirects itself: point straight to where that one goes.", new Dictionary<string, string[]> { ["to"] = ["That address redirects too. No chains."] });

        var now = store.Now;
        var redirect = existing ?? new Redirect { Id = Guid.CreateVersion7(), Site = site!, FromPath = from!, Source = request.Source == RedirectSources.V1 ? RedirectSources.V1 : RedirectSources.Manual, CreatedAtUtc = now };
        redirect.To = to!;
        redirect.StatusCode = status;
        redirect.Note = note;
        redirect.UpdatedAtUtc = now;
        if (existing is null) db.Redirects.Add(redirect);

        // Redirects that led here now lead straight to the new target: no chains.
        var repointed = await db.Redirects.Where(r => r.Site == site && r.To == from && r.Id != redirect.Id).ToListAsync(ct);
        foreach (var r in repointed) { r.To = redirect.To; r.UpdatedAtUtc = now; }

        db.Audit(caller.UserId, existing is null ? ContentAuditActions.RedirectCreated : ContentAuditActions.RedirectChanged, "content_redirect", redirect.Id.ToString(),
            AuditEntries.Details(new { site, from, to, statusCode = status, repointed = repointed.Select(r => r.FromPath).ToList() }));
        store.RedirectsChanged(site!);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return ApiResults.Conflict("Someone else changed this redirect. Reload and try again.");
        }
        catch (DbUpdateException)
        {
            return ApiResults.Conflict($"{from} was given a redirect at the same moment. Reload and try again.");
        }
        db.ChangeTracker.Clear();
        var fresh = await db.Redirects.AsNoTracking().FirstAsync(r => r.Id == redirect.Id, ct);
        var message = repointed.Count > 0 ? $"Saved. {repointed.Count} older redirect(s) now go straight to the new address." : "Saved.";
        return existing is null ? ApiResults.Created(ContentViews.Redirect(fresh), message) : ApiResults.Ok(ContentViews.Redirect(fresh), message);
    }

    /// <summary>Why <paramref name="path"/> can't be redirected: a page or catalog record answers there today.</summary>
    private async Task<string?> LiveAsync(string site, string path, CancellationToken ct)
    {
        var parts = path.Trim('/').Split('/');
        if (parts.Length == 2 && Locales.IsLaunch(parts[0])
            && await store.Db.PageSlugs.AnyAsync(s => s.Site == site && s.Locale == parts[0] && s.Value == parts[1], ct))
            return "A page of this site answers at that address. Change the page's address instead.";
        if (site == ContentSites.Travel && parts.Length == 3 && Locales.IsLaunch(parts[0]) && parts[1] is "tours" or "destinations" or "festivals"
            && await catalog.HasAddressAsync(parts[1].TrimEnd('s'), parts[0], parts[2], ct))
            return "A tour, destination or festival answers at that address.";
        return null;
    }
}
