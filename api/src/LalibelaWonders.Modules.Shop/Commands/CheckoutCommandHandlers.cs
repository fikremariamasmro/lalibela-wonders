using LalibelaWonders.Modules.Shop.Contracts;
using LalibelaWonders.Modules.Shop.Infrastructure;
using LalibelaWonders.Modules.Shop.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Http;
using LalibelaWonders.Shared.Localization;
using LalibelaWonders.Shared.Payments;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace LalibelaWonders.Modules.Shop.Commands;

/// <summary>Checkout (docs/modules/shop/workflows.md#buy-customer): the server prices everything, reserves the stock in
/// one transaction, places the order, asks Payments for the total and emails the payment instructions.</summary>
internal sealed class CheckoutCommandHandlers(ShopStore store, StockOps stock, Shipping shipping, ShopNotifier notify, IPaymentLedger ledger, ITurnstile turnstile, IConfiguration configuration)
{
    private const int PerEmailPerHour = 5;

    public async Task<IResult> PlaceAsync(CheckoutRequest r, string? remoteIp, CancellationToken ct)
    {
        if (!string.IsNullOrEmpty(r.Website)) return ApiResults.Created(new OrderPlaced("LWS-0000-0000", ""), "Thank you.");
        if (!await turnstile.VerifyAsync(r.Turnstile, remoteIp, ct))
            return ApiResults.Validation("Please confirm you're not a robot.", new Dictionary<string, string[]> { ["turnstile"] = ["Please confirm you're not a robot."] });

        var e = new Dictionary<string, string[]>();
        var locale = Locales.IsLaunch(r.Locale) ? r.Locale! : null;
        if (locale is null) e["locale"] = ["English, German or French."];
        var name = ShopRules.Blank(r.Name);
        if (name is null || name.Length > 120) e["name"] = ["Your name, please."];
        var email = ShopRules.Blank(r.Email);
        if (!ShopRules.Email(email)) e["email"] = ["An email address we can write to, please."];
        var phone = ShopRules.Blank(r.Phone);
        if (!ShopRules.Phone(phone)) e["phone"] = ["Digits, spaces and + only, at most 20."];
        var a = r.Address;
        var country = ShopRules.Blank(a?.Country)?.ToUpperInvariant();
        if (ShopRules.Blank(a?.Name) is not { Length: <= 120 }) e["address.name"] = ["Who receives it."];
        if (ShopRules.Blank(a?.Line1) is not { Length: <= 120 }) e["address.line1"] = ["Street and number."];
        if (ShopRules.Blank(a?.Line2)?.Length > 120) e["address.line2"] = ["At most 120 characters."];
        if (ShopRules.Blank(a?.City) is not { Length: <= 80 }) e["address.city"] = ["The town or city."];
        if (ShopRules.Blank(a?.Region)?.Length > 80) e["address.region"] = ["At most 80 characters."];
        if (ShopRules.Blank(a?.PostalCode)?.Length > 20) e["address.postalCode"] = ["At most 20 characters."];
        if (!ShopRules.Country(country)) e["address.country"] = ["Choose a country."];
        if (r.Method is null || !ShippingMethods.All.Contains(r.Method)) e["method"] = ["Choose how to send it."];
        var gift = ShopRules.Blank(r.GiftMessage);
        if (gift?.Length > 300) e["giftMessage"] = ["At most 300 characters."];
        var note = ShopRules.Blank(r.Note);
        if (note?.Length > 1000) e["note"] = ["At most 1,000 characters."];
        if (!r.Consent) e["consent"] = ["Please agree to the terms of sale."];
        var input = (r.Lines ?? []).GroupBy(l => l.VariantId).Select(g => (VariantId: g.Key, Quantity: g.Sum(x => x.Quantity))).ToList();
        if (input.Count is 0 or > 20 || input.Any(l => l.Quantity is < 1 or > 10)) e["lines"] = ["One to 20 pieces, up to 10 of each."];
        if (e.Count > 0) return ApiResults.Validation("Please check the highlighted fields.", e);

        var since = store.Now.AddHours(-1);
        if (await store.Db.Orders.CountAsync(o => o.Email == email && o.CreatedAtUtc >= since, ct) >= PerEmailPerHour)
            return ApiResults.Conflict("We already have several orders from you in the last hour. For anything urgent, message us on WhatsApp.");

        var ids = input.Select(l => l.VariantId).ToList();
        var variants = await store.Db.Variants.AsNoTracking().Where(v => ids.Contains(v.Id) && v.Active).ToListAsync(ct);
        var productIds = variants.Select(v => v.ProductId).Distinct().ToList();
        var products = await store.Db.Products.AsNoTracking().Where(p => productIds.Contains(p.Id) && p.Status == ProductStatus.Published).ToDictionaryAsync(p => p.Id, ct);
        var lines = input.Select(l => (Variant: variants.FirstOrDefault(v => v.Id == l.VariantId), l.Quantity)).ToList();
        if (lines.Any(l => l.Variant is null || !products.ContainsKey(l.Variant.ProductId)))
            return ApiResults.Conflict("Something in your cart is no longer for sale. Please check your cart.");
        var priced = lines.Select(l => (Variant: l.Variant!, l.Quantity)).ToList();
        var weight = Shipping.Weight(priced);
        var option = (await shipping.OptionsAsync(country!, weight, ct)).FirstOrDefault(o => o.Method == r.Method);
        if (option is null)
            return ApiResults.Validation("We can't send this to that country with that method.", new Dictionary<string, string[]> { ["method"] = ["Not available for this country or parcel."] });

        var (token, hash) = OrderTokens.New();
        var subtotal = priced.Sum(l => l.Variant.PriceCents * l.Quantity);
        var hours = configuration.GetValue<int?>("Shop:ReservationHours") ?? 72;
        var order = new Order
        {
            Id = Guid.CreateVersion7(), Status = OrderStatus.Placed, Name = name!, Email = email!, Phone = phone, Locale = locale!,
            Address = new Address { Name = a!.Name!.Trim(), Line1 = a.Line1!.Trim(), Line2 = ShopRules.Blank(a.Line2), City = a.City!.Trim(), Region = ShopRules.Blank(a.Region), PostalCode = ShopRules.Blank(a.PostalCode), Country = country! },
            Method = r.Method!, SubtotalCents = subtotal, ShippingCents = option.PriceCents, TotalCents = subtotal + option.PriceCents, WeightGrams = weight,
            DaysMin = option.DaysMin, DaysMax = option.DaysMax, ReservedUntilUtc = store.Now.AddHours(hours), TrackingTokenHash = hash, TrackingTokenProtected = notify.ProtectToken(token),
            GiftMessage = gift, Note = note, ConsentAtUtc = store.Now, CreatedAtUtc = store.Now, UpdatedAtUtc = store.Now,
        };
        order.Lines = [.. priced.Select(l =>
        {
            var p = products[l.Variant.ProductId];
            var title = p.Translations.GetValueOrDefault(locale!) is { Status: TranslationStatus.Reviewed, Title: { } t } ? t : p.Translations.GetValueOrDefault(Locales.Default)?.Title ?? p.Code;
            return new OrderLine { Id = Guid.CreateVersion7(), OrderId = order.Id, VariantId = l.Variant.Id, ProductId = p.Id, Title = title, Sku = l.Variant.Sku,
                Option = l.Variant.Options.GetValueOrDefault(locale!) ?? l.Variant.Options.GetValueOrDefault(Locales.Default), UnitCents = l.Variant.PriceCents, Quantity = l.Quantity, WeightGrams = l.Variant.WeightGrams };
        })];

        await using (var tx = await store.Db.Database.BeginTransactionAsync(ct))
        {
            foreach (var l in priced)
            {
                if (await stock.ReserveAsync(l.Variant.Id, l.Quantity, order.Id, ct)) continue;
                await tx.RollbackAsync(ct);
                var left = await store.Db.Variants.AsNoTracking().Where(v => v.Id == l.Variant.Id).Select(v => v.OnHand - v.Reserved).FirstAsync(ct);
                return ApiResults.Conflict(left <= 0 ? "Sorry, one of the pieces has just sold out. Please check your cart." : $"Sorry, only {left} of one of the pieces is left. Please check your cart.");
            }
            order.Reference = await store.NextReferenceAsync(ct);
            store.Db.Orders.Add(order);
            store.Db.StatusChanges.Add(new OrderStatusChange { Id = Guid.CreateVersion7(), OrderId = order.Id, ToStatus = OrderStatus.Placed, AtUtc = store.Now });
            var instructions = await ledger.InstructionsAsync("shop", order.Locale, ct);
            notify.Customer(order, ShopNotifications.OrderPlaced, new()
            {
                ["lines"] = ShopNotifier.Lines(order), ["subtotal"] = ShopNotifier.Money(order.SubtotalCents, order.Locale), ["shipping"] = ShopNotifier.Money(order.ShippingCents, order.Locale),
                ["total"] = ShopNotifier.Money(order.TotalCents, order.Locale), ["method"] = ShopNotifier.Method(order),
                ["instructions"] = instructions?.AsText(order.Locale, order.Reference) ?? "", ["reservedUntil"] = ShopNotifier.When(order.ReservedUntilUtc, order.Locale),
                ["track"] = notify.TrackLink(order.Locale, token),
            });
            await notify.StaffAsync(ShopPermissionCodes.OrdersManage, ShopNotifications.OrderNew, new()
                { ["reference"] = order.Reference, ["name"] = order.Name, ["total"] = ShopNotifier.Money(order.TotalCents, "en"), ["country"] = country!, ["link"] = notify.AdminLink(order) }, ct);
            store.Changed("products");
            store.Db.Audit(null, ShopAuditActions.OrderPlaced, "order", order.Id.ToString(), AuditEntries.Details(new { order.Reference, order.TotalCents, items = order.Lines.Sum(l => l.Quantity), country }));
            await store.Db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        }
        await ledger.ReplaceRequestsAsync(OrderOwner.Type, order.Id, order.Reference, [new LedgerRequest("full", order.TotalCents, DateOnly.FromDateTime(order.ReservedUntilUtc.UtcDateTime))], null, ct);
        return ApiResults.Created(new OrderPlaced(order.Reference, token), "Thank you: your order is placed.");
    }
}
