using LalibelaWonders.Modules.Catalog.Contracts;
using LalibelaWonders.Modules.Catalog.Infrastructure;
using LalibelaWonders.Modules.Catalog.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Localization;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using System.Globalization;

namespace LalibelaWonders.Modules.Catalog.Commands;

/// <summary>Dated runs of a tour (docs/modules/catalog/domain-model.md#departures). Need
/// <see cref="CatalogPermissionCodes.DeparturesManage"/>: a departure is a promise to customers.</summary>
internal sealed class DepartureCommandHandlers(CatalogStore store, TimeProvider clock)
{
    public const int MaxSeats = 60, MaxNote = 300, MaxReason = 300;

    public async Task<IResult> CreateAsync(Caller caller, Guid tourId, CreateDepartureRequest request, CancellationToken ct)
    {
        if (!caller.HasPermission(CatalogPermissionCodes.DeparturesManage)) return ApiResults.Forbidden();
        var db = store.Db;
        var tour = await db.Tours.FirstOrDefaultAsync(t => t.Id == tourId, ct);
        if (tour is null) return ApiResults.NotFound(CatalogStore.NotFound(CatalogTypes.Tour));
        if (tour.Status == RecordStatus.Archived) return ApiResults.Conflict("This tour is archived. Restore it before adding departures.");
        if (!TourModes.HasDepartures(tour.Mode)) return ApiResults.Conflict("This tour runs privately on any date. Change it to scheduled or both to add departures.");

        var status = request.Status ?? DepartureStatus.Open;
        var errors = new Dictionary<string, string[]>();
        if (request.StartDate is not { } start) errors["startDate"] = ["Choose the start date."];
        else if (start <= store.Today) errors["startDate"] = ["A new departure starts in the future."];
        if (request.Seats is < 1 or > MaxSeats) errors["seats"] = [$"Seats are 1 to {MaxSeats}."];
        if (request.PriceCents is <= 0 or > PriceRules.MaxPriceCents) errors["priceCents"] = ["The price per person is more than 0 and at most $100,000."];
        if (status is not (DepartureStatus.Open or DepartureStatus.Guaranteed or DepartureStatus.Closed)) errors["status"] = ["A new departure is open, guaranteed or closed."];
        var notes = Notes(request.Notes, errors);
        if (errors.Count == 0 && await FestivalProblemAsync(request.FestivalId, request.StartDate!.Value, tour.Days, ct) is { } festivalProblem) errors["festivalId"] = [festivalProblem];
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);

        var now = clock.GetUtcNow();
        var departure = new Departure
        {
            Id = Guid.CreateVersion7(), TourId = tourId, StartDate = request.StartDate!.Value, Seats = request.Seats, PriceCents = request.PriceCents,
            Status = status, FestivalId = request.FestivalId, Translations = notes, CreatedAtUtc = now, UpdatedAtUtc = now,
        };
        db.Departures.Add(departure);
        db.Audit(caller.UserId, CatalogAuditActions.DepartureCreated, Entity, departure.Id.ToString(), AuditEntries.Details(new
        {
            tourId, startDate = departure.StartDate, departure.Seats, departure.PriceCents, departure.Status, departure.FestivalId,
        }));
        if (tour.Status == RecordStatus.Published) store.Changed(CatalogTypes.Tour, tourId, "departures");
        await db.SaveChangesAsync(ct);
        return ApiResults.Created(CatalogViews.Departure(departure, tour), "Departure added.");
    }

    public async Task<IResult> UpdateAsync(Caller caller, Guid id, UpdateDepartureRequest request, CancellationToken ct)
    {
        if (!caller.HasPermission(CatalogPermissionCodes.DeparturesManage)) return ApiResults.Forbidden();
        var db = store.Db;
        var departure = await db.Departures.FirstOrDefaultAsync(d => d.Id == id, ct);
        if (departure is null) return ApiResults.NotFound("That departure doesn't exist.");
        if (!uint.TryParse(request.Version, NumberStyles.None, CultureInfo.InvariantCulture, out var version)) return ApiResults.Validation("The version is missing.");
        if (version != departure.Version) return ApiResults.Conflict(Stale);
        if (departure.Status == DepartureStatus.Cancelled) return ApiResults.Conflict("This departure is cancelled and can't be changed.");
        var tour = await db.Tours.AsNoTracking().FirstAsync(t => t.Id == departure.TourId, ct);

        var status = request.Status ?? departure.Status;
        var errors = new Dictionary<string, string[]>();
        if (!DepartureStatus.All.Contains(status)) errors["status"] = ["The status is open, guaranteed, closed or cancelled."];
        if (request.Seats is < 1 or > MaxSeats) errors["seats"] = [$"Seats are 1 to {MaxSeats}."];
        if (request.PriceCents is <= 0 or > PriceRules.MaxPriceCents) errors["priceCents"] = ["The price per person is more than 0 and at most $100,000."];
        var reason = TextRules.Blank(request.CancelReason);
        if (status == DepartureStatus.Cancelled && reason is null) errors["cancelReason"] = ["Say why it's cancelled."];
        if (reason?.Length > MaxReason) errors["cancelReason"] = [$"At most {MaxReason} characters."];
        var notes = Notes(request.Notes, errors);
        if (errors.Count == 0 && request.FestivalId != departure.FestivalId && await FestivalProblemAsync(request.FestivalId, departure.StartDate, tour.Days, ct) is { } festivalProblem)
            errors["festivalId"] = [festivalProblem];
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);
        if (request.Seats < departure.SeatsHeld)
            return ApiResults.Conflict($"{departure.SeatsHeld} seats are already held. Seats can't go below that.");
        if (status == DepartureStatus.Cancelled && departure.SeatsHeld > 0)
            return ApiResults.Conflict($"{departure.SeatsHeld} seats are held. Move or refund those bookings before cancelling.");

        var before = new { departure.Seats, departure.PriceCents, departure.Status, departure.FestivalId };
        (departure.Seats, departure.PriceCents, departure.Status, departure.FestivalId, departure.Translations) = (request.Seats, request.PriceCents, status, request.FestivalId, notes);
        departure.CancelReason = status == DepartureStatus.Cancelled ? reason : null;
        departure.UpdatedAtUtc = clock.GetUtcNow();
        var after = new { departure.Seats, departure.PriceCents, departure.Status, departure.FestivalId };

        var cancelled = before.Status != DepartureStatus.Cancelled && status == DepartureStatus.Cancelled;
        db.Audit(caller.UserId, cancelled ? CatalogAuditActions.DepartureCancelled : CatalogAuditActions.DepartureChanged, Entity, id.ToString(),
            AuditEntries.Details(new { tourId = departure.TourId, before, after, reason = cancelled ? reason : null }));
        if (tour.Status == RecordStatus.Published) store.Changed(CatalogTypes.Tour, tour.Id, "departures");
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return ApiResults.Conflict(Stale);
        }
        return ApiResults.Ok(CatalogViews.Departure(departure, tour), cancelled ? "Departure cancelled." : "Departure saved. Quotes already made keep their price.");
    }

    private const string Entity = "catalog_departure";
    private const string Stale = "Someone else changed this departure. Reload it and make your change again.";

    private static Dictionary<string, Texts> Notes(IReadOnlyDictionary<string, string>? input, Dictionary<string, string[]> errors)
    {
        var notes = new Dictionary<string, Texts>();
        foreach (var (locale, text) in input ?? new Dictionary<string, string>())
        {
            if (!Locales.IsLaunch(locale)) { errors[$"notes.{locale}"] = [$"Notes are written in {string.Join(", ", Locales.Launch)}."]; continue; }
            var note = TextRules.Blank(text);
            if (note?.Length > MaxNote) errors[$"notes.{locale}"] = [$"At most {MaxNote} characters."];
            else if (note is not null) notes[locale] = new Texts { Note = note };
        }
        return notes;
    }

    /// <summary>A festival departure must overlap that year's festival dates.</summary>
    private async Task<string?> FestivalProblemAsync(Guid? festivalId, DateOnly start, int days, CancellationToken ct)
    {
        if (festivalId is not { } fid) return null;
        var festival = await CatalogStore.WithParts(store.Db.Festivals.AsNoTracking()).FirstOrDefaultAsync(f => f.Id == fid, ct);
        if (festival is null || festival.Status == RecordStatus.Archived) return "That festival doesn't exist or is archived.";
        return FestivalDates.Overlaps(festival, start, days) ? null : "The departure doesn't overlap the festival's dates that year.";
    }
}
