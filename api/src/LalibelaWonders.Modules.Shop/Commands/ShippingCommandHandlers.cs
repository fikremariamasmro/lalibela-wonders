using LalibelaWonders.Modules.Shop.Contracts;
using LalibelaWonders.Modules.Shop.Infrastructure;
using LalibelaWonders.Modules.Shop.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Shop.Commands;

/// <summary>Shipping zones and their rates, saved as a whole (docs/modules/shop/workflows.md#set-up-the-shop-staff).</summary>
internal sealed class ShippingCommandHandlers(ShopStore store)
{
    public async Task<IResult> SaveAsync(Caller caller, ShippingRequest r, CancellationToken ct)
    {
        if (!caller.HasPermission(ShopPermissionCodes.SettingsManage)) return ApiResults.Forbidden();
        var zones = r.Zones ?? [];
        var e = new Dictionary<string, string[]>();
        if (zones.Count > 20) e["zones"] = ["At most 20 zones."];
        var seen = new HashSet<string>(StringComparer.Ordinal);
        for (var i = 0; i < zones.Count; i++)
        {
            var z = zones[i];
            if (ShopRules.Blank(z.Name) is not { Length: <= 80 }) e[$"zones.{i}.name"] = ["A name, at most 80 characters."];
            var countries = (z.Countries ?? []).Select(c => c.Trim().ToUpperInvariant()).ToList();
            if (countries.Count == 0) e[$"zones.{i}.countries"] = ["At least one country, or * for the rest of the world."];
            foreach (var c in countries)
            {
                if (c != "*" && !ShopRules.Country(c)) e[$"zones.{i}.countries"] = [$"\"{c}\" isn't a country code."];
                else if (z.Active && !seen.Add(c)) e[$"zones.{i}.countries"] = [$"{c} is already in another zone."];
            }
            var rates = z.Rates ?? [];
            if (rates.Count > 40) e[$"zones.{i}.rates"] = ["At most 40 rates."];
            for (var j = 0; j < rates.Count; j++)
            {
                var x = rates[j];
                if (x.Method is null || !ShippingMethods.All.Contains(x.Method)) e[$"zones.{i}.rates.{j}.method"] = ["Standard or express."];
                if (x.MaxWeightGrams is < 100 or > 70_000) e[$"zones.{i}.rates.{j}.maxWeightGrams"] = ["100 g to 70 kg."];
                if (x.PriceCents is < 0 or > 1_000_000) e[$"zones.{i}.rates.{j}.priceCents"] = ["US$ 0 to 10,000."];
                if (x.DaysMin < 1 || x.DaysMax < x.DaysMin || x.DaysMax > 90) e[$"zones.{i}.rates.{j}.days"] = ["Days from 1, the most at least the least."];
            }
            if (rates.GroupBy(x => (x.Method, x.MaxWeightGrams)).Any(g => g.Count() > 1)) e[$"zones.{i}.rates"] = ["Two rates for the same method and weight."];
        }
        // Every country can order: one active zone must cover the rest of the world (docs/modules/shop/workflows.md).
        if (!zones.Any(z => z.Active && (z.Countries ?? []).Any(c => c.Trim() == "*") && (z.Rates?.Count ?? 0) > 0))
            e["zones"] = ["Keep an active rest-of-the-world zone (*) with at least one rate, so customers anywhere can order."];
        if (e.Count > 0) return ApiResults.Validation("Check the highlighted fields.", e);

        var existing = await store.Db.Zones.Include(z => z.Rates).ToListAsync(ct);
        var kept = new HashSet<Guid>();
        for (var i = 0; i < zones.Count; i++)
        {
            var z = zones[i];
            var zone = z.Id is { } id ? existing.FirstOrDefault(x => x.Id == id) : null;
            if (zone is null) { zone = new ShippingZone { Id = Guid.CreateVersion7() }; store.Db.Zones.Add(zone); }
            zone.Name = z.Name!.Trim(); zone.Countries = [.. (z.Countries ?? []).Select(c => c.Trim().ToUpperInvariant()).Distinct()]; zone.Active = z.Active; zone.SortOrder = i;
            store.Db.Rates.RemoveRange(zone.Rates);
            zone.Rates = [.. (z.Rates ?? []).Select(x => new ShippingRate
                { Id = Guid.CreateVersion7(), ZoneId = zone.Id, Method = x.Method!, MaxWeightGrams = x.MaxWeightGrams, PriceCents = x.PriceCents, DaysMin = x.DaysMin, DaysMax = x.DaysMax })];
            store.Db.Rates.AddRange(zone.Rates);
            kept.Add(zone.Id);
        }
        store.Db.Zones.RemoveRange(existing.Where(z => !kept.Contains(z.Id)));
        store.Changed("shipping");
        store.Db.Audit(caller.UserId, ShopAuditActions.ShippingSaved, "shipping", "zones", AuditEntries.Details(new { zones = zones.Count, rates = zones.Sum(z => z.Rates?.Count ?? 0) }));
        await store.Db.SaveChangesAsync(ct);
        return ApiResults.Ok(new { zones = zones.Count }, "Shipping saved.");
    }
}
