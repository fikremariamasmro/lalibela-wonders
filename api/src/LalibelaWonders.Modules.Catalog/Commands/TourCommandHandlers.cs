using LalibelaWonders.Modules.Catalog.Contracts;
using LalibelaWonders.Modules.Catalog.Infrastructure;
using LalibelaWonders.Modules.Catalog.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Media;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Catalog.Commands;

/// <summary>A tour's language-neutral structure (with <see cref="CatalogPermissionCodes.Edit"/>) and its
/// prices (with <see cref="CatalogPermissionCodes.PricesManage"/>).</summary>
internal sealed class TourCommandHandlers(CatalogStore store, RecordSaver saver, IMediaLookup media, TimeProvider clock)
{
    public const int MaxDestinations = 20, MaxFestivals = 10, MaxFaqs = 40;

    public async Task<IResult> SaveStructureAsync(Caller caller, Guid id, TourStructureRequest request, CancellationToken ct)
    {
        if (!caller.HasPermission(CatalogPermissionCodes.Edit)) return ApiResults.Forbidden();
        var db = store.Db;
        var tour = await CatalogStore.WithParts(db.Tours).FirstOrDefaultAsync(t => t.Id == id, ct);
        if (tour is null) return ApiResults.NotFound(CatalogStore.NotFound(CatalogTypes.Tour));
        if (RecordEdits.Guard(CatalogTypes.Tour, tour, request.Version) is { } refused) return refused;

        var errors = new Dictionary<string, string[]>();
        var code = TextRules.Blank(request.Code)?.ToUpperInvariant() ?? tour.Code;
        if (RecordEdits.TourCodeProblem(code) is { } codeProblem) errors["code"] = [codeProblem];
        else if (code != tour.Code && await db.Tours.AnyAsync(t => t.Code == code && t.Id != id, ct)) errors["code"] = [$"Another tour has the code {code}."];
        var mode = request.Mode ?? tour.Mode;
        if (!TourModes.All.Contains(mode)) errors["mode"] = ["Choose private, scheduled or both."];
        if (request.Days is < 1 or > 30) errors["days"] = ["A tour is 1 to 30 days long."];
        if (request.Nights != request.Days && request.Nights != request.Days - 1) errors["nights"] = ["Nights are the days less one, or the same as the days with an overnight flight."];
        var themes = (request.Themes ?? []).Distinct().ToList();
        if (themes.Any(t => !CatalogVocabulary.Themes.Contains(t))) errors["themes"] = [$"Themes are {string.Join(", ", CatalogVocabulary.Themes)}."];
        var difficulty = request.Difficulty ?? tour.Difficulty;
        if (!CatalogVocabulary.Difficulties.Contains(difficulty)) errors["difficulty"] = ["Choose easy, moderate or challenging."];
        if (request.MinTravellers is < 1 or > 60 || request.MaxTravellers is < 1 or > 60 || request.MinTravellers > request.MaxTravellers)
            errors["maxTravellers"] = ["Group sizes are 1 to 60, and the smallest isn't more than the largest."];

        var destinationIds = (request.DestinationIds ?? []).ToList();
        var festivalIds = (request.FestivalIds ?? []).ToList();
        if (destinationIds.Count > MaxDestinations || destinationIds.Distinct().Count() != destinationIds.Count) errors["destinationIds"] = [$"Up to {MaxDestinations} destinations, each once."];
        if (festivalIds.Count > MaxFestivals || festivalIds.Distinct().Count() != festivalIds.Count) errors["festivalIds"] = [$"Up to {MaxFestivals} festivals, each once."];
        var places = new[] { request.StartDestinationId, request.EndDestinationId }.OfType<Guid>().Concat(destinationIds)
            .Concat((request.Itinerary ?? []).Select(d => d.OvernightDestinationId).OfType<Guid>()).Distinct().ToList();
        var knownPlaces = await db.Destinations.AsNoTracking().Where(d => places.Contains(d.Id) && d.Status != RecordStatus.Archived).Select(d => d.Id).ToListAsync(ct);
        if (destinationIds.Any(d => !knownPlaces.Contains(d))) errors["destinationIds"] = ["A destination doesn't exist or is archived."];
        if (request.StartDestinationId is { } start && !knownPlaces.Contains(start)) errors["startDestinationId"] = ["That destination doesn't exist or is archived."];
        if (request.EndDestinationId is { } end && !knownPlaces.Contains(end)) errors["endDestinationId"] = ["That destination doesn't exist or is archived."];
        var knownFestivals = await db.Festivals.AsNoTracking().Where(f => festivalIds.Contains(f.Id) && f.Status != RecordStatus.Archived).Select(f => f.Id).ToListAsync(ct);
        if (festivalIds.Any(f => !knownFestivals.Contains(f))) errors["festivalIds"] = ["A festival doesn't exist or is archived."];

        // Itinerary: day numbers 1..days, each once; attractions from the tour's own destinations.
        var days = (request.Itinerary ?? []).ToList();
        var ownDays = tour.Itinerary.ToDictionary(d => d.Id);
        var allowedAttractions = await db.Attractions.AsNoTracking().Where(a => destinationIds.Contains(a.DestinationId)).Select(a => a.Id).ToListAsync(ct);
        if (days.Count > 30) errors["itinerary"] = ["At most 30 days."];
        if (days.Select(d => d.DayNumber).Distinct().Count() != days.Count) errors["itinerary"] = ["Each day number appears once."];
        foreach (var (day, i) in days.Select((d, i) => (d, i)))
        {
            var key = $"itinerary.{i}";
            if (day.Id is { } dayId && !ownDays.ContainsKey(dayId)) errors[key] = ["That day isn't part of this tour."];
            else if (day.DayNumber < 1 || day.DayNumber > request.Days) errors[key] = [$"Day numbers run from 1 to {request.Days}."];
            else if (day.OvernightDestinationId is { } night && !knownPlaces.Contains(night)) errors[key] = ["The overnight place doesn't exist or is archived."];
            else if ((day.Meals ?? []).Any(m => !CatalogVocabulary.Meals.Contains(m))) errors[key] = ["Meals are breakfast, lunch and dinner."];
            else if ((day.AttractionIds ?? []).Any(a => !allowedAttractions.Contains(a))) errors[key] = ["An attraction isn't in one of the tour's destinations."];
        }
        var faqs = (request.Faqs ?? []).ToList();
        var ownFaqs = tour.Faqs.ToDictionary(f => f.Id);
        if (faqs.Count > MaxFaqs) errors["faqs"] = [$"At most {MaxFaqs} questions."];
        if (faqs.Any(f => f.Id is { } faqId && !ownFaqs.ContainsKey(faqId))) errors["faqs"] = ["A question isn't part of this tour."];
        if (faqs.Where(f => f.Id is not null).Select(f => f.Id).Distinct().Count() != faqs.Count(f => f.Id is not null)) errors["faqs"] = ["A question appears twice."];
        if (days.Where(d => d.Id is not null).Select(d => d.Id).Distinct().Count() != days.Count(d => d.Id is not null)) errors["itinerary"] = ["A day appears twice."];

        var gallery = (request.GalleryImageIds ?? []).ToList();
        await RecordEdits.CheckImagesAsync(media, request.CoverImageId, gallery, days.Select(d => d.ImageId).OfType<Guid>(), errors, ct);
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);

        // Apply. Rows keep their ids (and so their texts); new days and questions get new ones.
        (tour.Code, tour.Mode, tour.Days, tour.Nights, tour.Themes, tour.Difficulty) = (code, mode, request.Days, request.Nights, themes, difficulty);
        (tour.MinTravellers, tour.MaxTravellers, tour.StartDestinationId, tour.EndDestinationId) = (request.MinTravellers, request.MaxTravellers, request.StartDestinationId, request.EndDestinationId);
        (tour.CoverImageId, tour.GalleryImageIds, tour.Featured, tour.SortOrder) = (request.CoverImageId, gallery, request.Featured, request.SortOrder);

        foreach (var gone in tour.Destinations.Where(d => !destinationIds.Contains(d.DestinationId)).ToList()) tour.Destinations.Remove(gone);
        foreach (var (destinationId, position) in destinationIds.Select((d, i) => (d, i)))
        {
            if (tour.Destinations.FirstOrDefault(d => d.DestinationId == destinationId) is { } link) link.Position = position;
            else { var newLink = new TourDestination { TourId = id, DestinationId = destinationId, Position = position }; db.TourDestinations.Add(newLink); tour.Destinations.Add(newLink); }
        }
        foreach (var gone in tour.Festivals.Where(f => !festivalIds.Contains(f.FestivalId)).ToList()) tour.Festivals.Remove(gone);
        foreach (var festivalId in festivalIds.Where(f => tour.Festivals.All(x => x.FestivalId != f)))
        {
            var festivalLink = new TourFestival { TourId = id, FestivalId = festivalId };
            db.TourFestivals.Add(festivalLink);
            tour.Festivals.Add(festivalLink);
        }

        var keptDays = days.Where(d => d.Id is not null).Select(d => d.Id!.Value).ToHashSet();
        var removedDays = tour.Itinerary.Where(d => !keptDays.Contains(d.Id)).ToList();
        foreach (var gone in removedDays) tour.Itinerary.Remove(gone);
        var addedDays = 0;
        foreach (var input in days)
        {
            var day = input.Id is { } dayId ? ownDays[dayId] : null;
            if (day is null) { day = new TourDay { Id = Guid.CreateVersion7(), TourId = id }; db.TourDays.Add(day); tour.Itinerary.Add(day); addedDays++; }
            (day.DayNumber, day.OvernightDestinationId, day.Meals, day.AttractionIds, day.ImageId) =
                (input.DayNumber, input.OvernightDestinationId, [.. (input.Meals ?? []).Distinct()], [.. (input.AttractionIds ?? []).Distinct()], input.ImageId);
        }
        var keptFaqs = faqs.Where(f => f.Id is not null).Select(f => f.Id!.Value).ToHashSet();
        var removedFaqs = tour.Faqs.Where(f => !keptFaqs.Contains(f.Id)).ToList();
        foreach (var gone in removedFaqs) tour.Faqs.Remove(gone);
        var addedFaqs = 0;
        foreach (var (input, position) in faqs.Select((f, i) => (f, i)))
        {
            var faq = input.Id is { } faqId ? ownFaqs[faqId] : null;
            if (faq is null) { faq = new TourFaq { Id = Guid.CreateVersion7(), TourId = id }; db.TourFaqs.Add(faq); tour.Faqs.Add(faq); addedFaqs++; }
            faq.Position = position;
        }
        // A new day or question has no texts yet, so no locale is complete any more.
        var backToDraft = addedDays + addedFaqs > 0 ? RecordEdits.BackToDraft(tour) : [];
        tour.UpdatedAtUtc = clock.GetUtcNow();

        db.Audit(caller.UserId, CatalogAuditActions.TourStructureChanged, CatalogTypes.AuditEntity(CatalogTypes.Tour), id.ToString(), AuditEntries.Details(new
        {
            addedDays, removedDays = removedDays.Count, addedFaqs, removedFaqs = removedFaqs.Count, backToDraft,
        }));
        if (tour.Status == RecordStatus.Published) store.Changed(CatalogTypes.Tour, id);
        return await saver.SaveAsync(CatalogTypes.Tour, tour, backToDraft.Count > 0
            ? $"Saved. {string.Join(", ", backToDraft)} went back to draft until the new parts are written."
            : "Saved.", ct);
    }

    public async Task<IResult> SavePricesAsync(Caller caller, Guid id, PricesRequest request, CancellationToken ct)
    {
        if (!caller.HasPermission(CatalogPermissionCodes.PricesManage)) return ApiResults.Forbidden();
        var db = store.Db;
        var tour = await CatalogStore.WithParts(db.Tours).FirstOrDefaultAsync(t => t.Id == id, ct);
        if (tour is null) return ApiResults.NotFound(CatalogStore.NotFound(CatalogTypes.Tour));
        if (RecordEdits.Guard(CatalogTypes.Tour, tour, request.Version) is { } refused) return refused;

        var tiers = (request.Tiers ?? []).ToList();
        var errors = new Dictionary<string, string[]>();
        if (request.PriceOnRequest && tiers.Count > 0) errors["tiers"] = ["A tour priced on request has no price levels."];
        else if (PriceRules.Problem(tiers) is { } tierProblem) errors["tiers"] = [tierProblem];
        if (request.SingleSupplementCents is <= 0 or > PriceRules.MaxPriceCents) errors["singleSupplementCents"] = ["The single supplement is more than 0, or left empty."];
        if (request.DepositPercent is < 10 or > 100) errors["depositPercent"] = ["The deposit is 10 to 100 percent, or left empty for the site default."];
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);

        var before = CatalogViews.Prices(tour);
        foreach (var old in tour.PriceTiers.ToList()) tour.PriceTiers.Remove(old);
        foreach (var t in tiers.OrderBy(t => t.MinTravellers))
        {
            var tier = new PriceTier { Id = Guid.CreateVersion7(), TourId = id, MinTravellers = t.MinTravellers, MaxTravellers = t.MaxTravellers, PriceCents = t.PriceCents };
            db.PriceTiers.Add(tier); // added explicitly: a client-made id would otherwise read as an existing row
            tour.PriceTiers.Add(tier);
        }
        (tour.PriceOnRequest, tour.SingleSupplementCents, tour.DepositPercent) = (request.PriceOnRequest, request.SingleSupplementCents, request.DepositPercent);
        tour.UpdatedAtUtc = clock.GetUtcNow();
        var after = CatalogViews.Prices(tour);

        db.Audit(caller.UserId, CatalogAuditActions.PricesChanged, CatalogTypes.AuditEntity(CatalogTypes.Tour), id.ToString(), AuditEntries.Details(new
        {
            before = new { before.PriceOnRequest, before.Tiers, before.SingleSupplementCents, before.DepositPercent },
            after = new { after.PriceOnRequest, after.Tiers, after.SingleSupplementCents, after.DepositPercent },
        }));
        if (tour.Status == RecordStatus.Published) store.Changed(CatalogTypes.Tour, id);
        return await saver.SaveAsync(CatalogTypes.Tour, tour, "Prices saved. Quotes already made keep their prices.", ct);
    }
}
