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

/// <summary>The structure of destinations (with their attractions) and festivals (with their date rule and
/// per-year corrections). All need <see cref="CatalogPermissionCodes.Edit"/>.</summary>
internal sealed class PlaceCommandHandlers(CatalogStore store, RecordSaver saver, IMediaLookup media, TimeProvider clock)
{
    public const int MaxAttractions = 100;

    public async Task<IResult> SaveDestinationAsync(Caller caller, Guid id, DestinationStructureRequest request, CancellationToken ct)
    {
        if (!caller.HasPermission(CatalogPermissionCodes.Edit)) return ApiResults.Forbidden();
        var db = store.Db;
        var destination = await CatalogStore.WithParts(db.Destinations).FirstOrDefaultAsync(d => d.Id == id, ct);
        if (destination is null) return ApiResults.NotFound(CatalogStore.NotFound(CatalogTypes.Destination));
        if (RecordEdits.Guard(CatalogTypes.Destination, destination, request.Version) is { } refused) return refused;

        var errors = new Dictionary<string, string[]>();
        var region = TextRules.Blank(request.Region);
        if (region?.Length > 60) errors["region"] = ["At most 60 characters."];
        if (LocationProblem(request.Latitude, request.Longitude) is { } where) errors["latitude"] = [where];
        var months = (request.BestMonths ?? []).Distinct().Order().ToList();
        if (months.Any(m => m is < 1 or > 12)) errors["bestMonths"] = ["Months are 1 (January) to 12 (December)."];
        var attractions = (request.Attractions ?? []).ToList();
        var own = destination.Attractions.ToDictionary(a => a.Id);
        if (attractions.Count > MaxAttractions) errors["attractions"] = [$"At most {MaxAttractions} attractions."];
        if (attractions.Where(a => a.Id is not null).Select(a => a.Id).Distinct().Count() != attractions.Count(a => a.Id is not null)) errors["attractions"] = ["An attraction appears twice."];
        foreach (var (a, i) in attractions.Select((a, i) => (a, i)))
        {
            if (a.Id is { } attractionId && !own.ContainsKey(attractionId)) errors[$"attractions.{i}"] = ["That attraction isn't part of this destination."];
            else if (!CatalogVocabulary.AttractionKinds.Contains(a.Kind ?? "")) errors[$"attractions.{i}"] = [$"The kind is one of {string.Join(", ", CatalogVocabulary.AttractionKinds)}."];
            else if (LocationProblem(a.Latitude, a.Longitude) is { } attractionWhere) errors[$"attractions.{i}"] = [attractionWhere];
        }
        var gallery = (request.GalleryImageIds ?? []).ToList();
        await RecordEdits.CheckImagesAsync(media, request.CoverImageId, gallery, attractions.Select(a => a.ImageId).OfType<Guid>(), errors, ct);
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);

        var kept = attractions.Where(a => a.Id is not null).Select(a => a.Id!.Value).ToHashSet();
        var removed = destination.Attractions.Where(a => !kept.Contains(a.Id)).ToList();
        if (removed.Count > 0)
        {
            var removedIds = removed.Select(a => a.Id).ToList();
            var visited = await db.TourDays.AsNoTracking().Where(d => d.AttractionIds.Any(a => removedIds.Contains(a))).Select(d => d.TourId).Distinct().ToListAsync(ct);
            if (visited.Count > 0)
            {
                var codes = await db.Tours.AsNoTracking().Where(t => visited.Contains(t.Id)).Select(t => t.Code).OrderBy(c => c).ToListAsync(ct);
                return ApiResults.Conflict($"A removed attraction is visited on tour days ({string.Join(", ", codes)}). Take it out of those days first.");
            }
        }

        (destination.Region, destination.Latitude, destination.Longitude, destination.BestMonths) = (region, request.Latitude, request.Longitude, [.. months.Select(m => (short)m)]);
        (destination.CoverImageId, destination.GalleryImageIds, destination.Featured, destination.SortOrder) = (request.CoverImageId, gallery, request.Featured, request.SortOrder);
        foreach (var gone in removed) destination.Attractions.Remove(gone);
        var added = 0;
        foreach (var (input, position) in attractions.Select((a, i) => (a, i)))
        {
            var row = input.Id is { } attractionId ? own[attractionId] : null;
            if (row is null) { row = new Attraction { Id = Guid.CreateVersion7(), DestinationId = id }; db.Attractions.Add(row); destination.Attractions.Add(row); added++; }
            (row.Kind, row.Latitude, row.Longitude, row.Unesco, row.ImageId, row.SortOrder) = (input.Kind!, input.Latitude, input.Longitude, input.Unesco, input.ImageId, position);
        }
        var backToDraft = added > 0 ? RecordEdits.BackToDraft(destination) : [];
        destination.UpdatedAtUtc = clock.GetUtcNow();

        db.Audit(caller.UserId, CatalogAuditActions.DestinationStructureChanged, CatalogTypes.AuditEntity(CatalogTypes.Destination), id.ToString(),
            AuditEntries.Details(new { addedAttractions = added, removedAttractions = removed.Count, backToDraft }));
        if (destination.Status == RecordStatus.Published) store.Changed(CatalogTypes.Destination, id);
        return await saver.SaveAsync(CatalogTypes.Destination, destination, backToDraft.Count > 0
            ? $"Saved. {string.Join(", ", backToDraft)} went back to draft until the new attractions are named."
            : "Saved.", ct);
    }

    public async Task<IResult> SaveFestivalAsync(Caller caller, Guid id, FestivalStructureRequest request, CancellationToken ct)
    {
        if (!caller.HasPermission(CatalogPermissionCodes.Edit)) return ApiResults.Forbidden();
        var db = store.Db;
        var festival = await CatalogStore.WithParts(db.Festivals).FirstOrDefaultAsync(f => f.Id == id, ct);
        if (festival is null) return ApiResults.NotFound(CatalogStore.NotFound(CatalogTypes.Festival));
        if (RecordEdits.Guard(CatalogTypes.Festival, festival, request.Version) is { } refused) return refused;

        var errors = new Dictionary<string, string[]>();
        var code = TextRules.Blank(request.Code)?.ToLowerInvariant() ?? festival.Code;
        if (RecordEdits.FestivalCodeProblem(code) is { } codeProblem) errors["code"] = [codeProblem];
        else if (code != festival.Code && await db.Festivals.AnyAsync(f => f.Code == code && f.Id != id, ct)) errors["code"] = [$"Another festival has the code {code}."];
        var rule = request.Rule ?? festival.Rule;
        var (month, day, easter) = rule == FestivalRules.Ethiopian ? (request.EthiopianMonth, request.EthiopianDay, (int?)null) : (null, null, request.EasterOffsetDays);
        if (FestivalDates.RuleProblem(rule, month, day, easter, request.StartOffsetDays, request.LengthDays) is { } ruleProblem) errors["rule"] = [ruleProblem];
        var destinationIds = (request.DestinationIds ?? []).Distinct().ToList();
        if (destinationIds.Count > 20) errors["destinationIds"] = ["At most 20 destinations."];
        var known = await db.Destinations.AsNoTracking().Where(d => destinationIds.Contains(d.Id) && d.Status != RecordStatus.Archived).Select(d => d.Id).ToListAsync(ct);
        if (destinationIds.Any(d => !known.Contains(d))) errors["destinationIds"] = ["A destination doesn't exist or is archived."];
        var gallery = (request.GalleryImageIds ?? []).ToList();
        await RecordEdits.CheckImagesAsync(media, request.CoverImageId, gallery, [], errors, ct);
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);

        var ruleBefore = new { festival.Rule, festival.EthiopianMonth, festival.EthiopianDay, festival.EasterOffsetDays, festival.StartOffsetDays, festival.LengthDays };
        (festival.Code, festival.Rule, festival.EthiopianMonth, festival.EthiopianDay, festival.EasterOffsetDays) = (code, rule, month, day, easter);
        (festival.StartOffsetDays, festival.LengthDays, festival.DestinationIds) = (request.StartOffsetDays, request.LengthDays, destinationIds);
        (festival.CoverImageId, festival.GalleryImageIds, festival.SortOrder) = (request.CoverImageId, gallery, request.SortOrder);
        festival.UpdatedAtUtc = clock.GetUtcNow();
        var ruleAfter = new { festival.Rule, festival.EthiopianMonth, festival.EthiopianDay, festival.EasterOffsetDays, festival.StartOffsetDays, festival.LengthDays };

        db.Audit(caller.UserId, CatalogAuditActions.FestivalStructureChanged, CatalogTypes.AuditEntity(CatalogTypes.Festival), id.ToString(),
            AuditEntries.Details(new { rule = ruleBefore.Equals(ruleAfter) ? null : new { before = ruleBefore, after = ruleAfter } }));
        if (festival.Status == RecordStatus.Published) store.Changed(CatalogTypes.Festival, id, "departures");
        return await saver.SaveAsync(CatalogTypes.Festival, festival, "Saved.", ct);
    }

    public async Task<IResult> SetDateOverrideAsync(Caller caller, Guid id, int year, FestivalDateOverrideRequest request, CancellationToken ct)
    {
        if (!caller.HasPermission(CatalogPermissionCodes.Edit)) return ApiResults.Forbidden();
        var db = store.Db;
        var festival = await CatalogStore.WithParts(db.Festivals).FirstOrDefaultAsync(f => f.Id == id, ct);
        if (festival is null) return ApiResults.NotFound(CatalogStore.NotFound(CatalogTypes.Festival));
        if (festival.Status == RecordStatus.Archived) return ApiResults.Conflict("This festival is archived. Restore it before changing it.");
        var today = store.Today;
        if (year < today.Year - 1 || year > today.Year + 10) return ApiResults.Validation($"Dates can be corrected for {today.Year - 1} to {today.Year + 10}.");
        if (request.StartDate is not { } start || request.EndDate is not { } end) return ApiResults.Validation("Give the first and last day.");
        if (start.Year != year) return ApiResults.Validation($"The first day falls in {year}.");
        if (end < start || end.DayNumber - start.DayNumber > 13) return ApiResults.Validation("The last day is on or after the first, at most 14 days in all.");
        var note = TextRules.Blank(request.Note);
        if (note?.Length > 200) return ApiResults.Validation("The note is at most 200 characters.");

        var row = festival.DateOverrides.FirstOrDefault(o => o.GregorianYear == year);
        var before = row is null ? null : new { start = row.StartDate, end = row.EndDate };
        if (row is null) { row = new FestivalDateOverride { FestivalId = id, GregorianYear = year }; db.FestivalDateOverrides.Add(row); festival.DateOverrides.Add(row); }
        (row.StartDate, row.EndDate, row.Note) = (start, end, note);
        festival.UpdatedAtUtc = clock.GetUtcNow();
        var computed = FestivalDates.Computed(festival, year);
        db.Audit(caller.UserId, CatalogAuditActions.FestivalDateOverridden, CatalogTypes.AuditEntity(CatalogTypes.Festival), id.ToString(), AuditEntries.Details(new
        {
            year, before, after = new { start, end }, computed = computed is null ? null : new { start = computed.Start, end = computed.End },
        }));
        if (festival.Status == RecordStatus.Published) store.Changed(CatalogTypes.Festival, id, "departures");
        return await saver.SaveAsync(CatalogTypes.Festival, festival, $"Dates for {year} set.", ct);
    }

    public async Task<IResult> RemoveDateOverrideAsync(Caller caller, Guid id, int year, CancellationToken ct)
    {
        if (!caller.HasPermission(CatalogPermissionCodes.Edit)) return ApiResults.Forbidden();
        var db = store.Db;
        var festival = await CatalogStore.WithParts(db.Festivals).FirstOrDefaultAsync(f => f.Id == id, ct);
        if (festival is null) return ApiResults.NotFound(CatalogStore.NotFound(CatalogTypes.Festival));
        var row = festival.DateOverrides.FirstOrDefault(o => o.GregorianYear == year);
        if (row is null) return ApiResults.NotFound($"There's no correction for {year}.");
        festival.DateOverrides.Remove(row);
        festival.UpdatedAtUtc = clock.GetUtcNow();
        db.Audit(caller.UserId, CatalogAuditActions.FestivalDateOverrideRemoved, CatalogTypes.AuditEntity(CatalogTypes.Festival), id.ToString(),
            AuditEntries.Details(new { year, removed = new { start = row.StartDate, end = row.EndDate } }));
        if (festival.Status == RecordStatus.Published) store.Changed(CatalogTypes.Festival, id, "departures");
        return await saver.SaveAsync(CatalogTypes.Festival, festival, $"Back to the computed dates for {year}.", ct);
    }

    private static string? LocationProblem(decimal? latitude, decimal? longitude)
    {
        if ((latitude is null) != (longitude is null)) return "Give both latitude and longitude, or neither.";
        if (latitude is < -90 or > 90 || longitude is < -180 or > 180) return "Latitude is -90 to 90 and longitude -180 to 180.";
        return null;
    }
}
