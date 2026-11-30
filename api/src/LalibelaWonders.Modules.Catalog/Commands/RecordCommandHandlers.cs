using LalibelaWonders.Modules.Catalog.Contracts;
using LalibelaWonders.Modules.Catalog.Infrastructure;
using LalibelaWonders.Modules.Catalog.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Localization;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Verb = LalibelaWonders.Modules.Catalog.CatalogAuditActions.Verb;

namespace LalibelaWonders.Modules.Catalog.Commands;

/// <summary>What tours, destinations and festivals have in common: creating a draft, one locale's texts
/// and address, and publishing (docs/modules/catalog/workflows.md).</summary>
internal sealed class RecordCommandHandlers(CatalogStore store, CatalogViews views, PublishChecks checks, RecordSaver saver, TimeProvider clock)
{
    public async Task<IResult> CreateAsync(Caller caller, string type, CreateRecordRequest request, CancellationToken ct)
    {
        if (!caller.HasPermission(CatalogPermissionCodes.Edit)) return ApiResults.Forbidden();
        var db = store.Db;
        var heading = TextRules.Blank(request.Heading);
        var noun = type == CatalogTypes.Tour ? "title" : "name";
        if (heading is null) return ApiResults.Validation($"Write the English {noun}.", new Dictionary<string, string[]> { ["heading"] = [$"Write the English {noun}."] });
        if (heading.Length > 120) return ApiResults.Validation($"The {noun} is at most 120 characters.", new Dictionary<string, string[]> { ["heading"] = ["At most 120 characters."] });

        var now = clock.GetUtcNow();
        var id = Guid.CreateVersion7();
        var english = type == CatalogTypes.Tour
            ? new Texts { Status = TranslationStatus.Draft, Title = heading }
            : new Texts { Status = TranslationStatus.Draft, Name = heading };
        var translations = new Dictionary<string, Texts> { [Locales.Default] = english };
        ICatalogRecord record;
        switch (type)
        {
            case CatalogTypes.Tour:
                var tourCode = request.Code is null ? await FreeTourCodeAsync(ct) : TextRules.Blank(request.Code)?.ToUpperInvariant();
                if (RecordEdits.TourCodeProblem(tourCode) is { } tourProblem) return ApiResults.Validation(tourProblem, new Dictionary<string, string[]> { ["code"] = [tourProblem] });
                if (await db.Tours.AnyAsync(t => t.Code == tourCode, ct)) return ApiResults.Conflict($"Another tour has the code {tourCode}.");
                var tour = new Tour { Id = id, Code = tourCode!, Translations = translations, CreatedAtUtc = now, UpdatedAtUtc = now };
                db.Tours.Add(tour);
                record = tour;
                break;
            case CatalogTypes.Destination:
                var destination = new Destination { Id = id, Translations = translations, CreatedAtUtc = now, UpdatedAtUtc = now };
                db.Destinations.Add(destination);
                record = destination;
                break;
            default:
                var festivalCode = TextRules.Blank(request.Code)?.ToLowerInvariant() ?? SlugRules.From(heading);
                if (RecordEdits.FestivalCodeProblem(festivalCode) is { } festivalProblem) return ApiResults.Validation(festivalProblem, new Dictionary<string, string[]> { ["code"] = [festivalProblem] });
                if (await db.Festivals.AnyAsync(f => f.Code == festivalCode, ct)) return ApiResults.Conflict($"Another festival has the code {festivalCode}.");
                var festival = new Festival { Id = id, Code = festivalCode, Translations = translations, CreatedAtUtc = now, UpdatedAtUtc = now, EthiopianMonth = 1, EthiopianDay = 1 };
                db.Festivals.Add(festival);
                record = festival;
                break;
        }
        var slug = await store.FreeSlugAsync(type, Locales.Default, heading, null, ct);
        db.Slugs.Add(new Slug { Id = Guid.CreateVersion7(), EntityType = type, EntityId = id, Locale = Locales.Default, Value = slug, IsCurrent = true, CreatedAtUtc = now });
        db.Audit(caller.UserId, CatalogAuditActions.For(type, Verb.Created), CatalogTypes.AuditEntity(type), id.ToString(), AuditEntries.Details(new { heading, slug }));
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            return ApiResults.Conflict($"Another {type} was created with the same code or address at the same moment. Try again.");
        }
        // Read back: the row version is the database's, not the one in memory.
        db.ChangeTracker.Clear();
        var created = await store.FindAsync(type, record.Id, tracking: false, ct);
        return ApiResults.Created(await views.DetailAsync(type, created!, ct), $"Created. Fill in the {type} and mark English reviewed when it's ready.");
    }

    public async Task<IResult> SaveTranslationAsync(Caller caller, string type, Guid id, string locale, TranslationRequest request, CancellationToken ct)
    {
        if (!caller.HasPermission(CatalogPermissionCodes.Edit)) return ApiResults.Forbidden();
        if (!Locales.IsLaunch(locale)) return ApiResults.Validation($"Texts are written in {string.Join(", ", Locales.Launch)}.");
        var record = await store.FindAsync(type, id, tracking: true, ct);
        if (record is null) return ApiResults.NotFound(CatalogStore.NotFound(type));
        if (RecordEdits.Guard(type, record, request.Version) is { } refused) return refused;
        var status = request.Status ?? TranslationStatus.Draft;
        if (status is not (TranslationStatus.Draft or TranslationStatus.Reviewed)) return ApiResults.Validation("The status is draft or reviewed.");

        var errors = new Dictionary<string, string[]>();
        var texts = TextRules.Clean(request.Texts, TextRules.ForRecord(type), "texts.", errors) with { Status = status };

        // Child rows' texts in this locale, by id. Rows not sent keep what they have.
        var childTexts = new Dictionary<Guid, Texts>();
        void Children(IReadOnlyList<ChildTextsInput>? inputs, IReadOnlyDictionary<Guid, Dictionary<string, Texts>> owned, IReadOnlyList<TextRules.Field> fields, string key)
        {
            foreach (var input in inputs ?? [])
            {
                if (!owned.ContainsKey(input.Id)) { errors[$"{key}.{input.Id}"] = [$"That isn't one of this {type}'s {key}."]; continue; }
                childTexts[input.Id] = TextRules.Clean(input.Texts, fields, $"{key}.{input.Id}.", errors);
            }
        }
        var days = (record as Tour)?.Itinerary.ToDictionary(d => d.Id, d => d.Translations) ?? [];
        var faqs = (record as Tour)?.Faqs.ToDictionary(f => f.Id, f => f.Translations) ?? [];
        var attractions = (record as Destination)?.Attractions.ToDictionary(a => a.Id, a => a.Translations) ?? [];
        Children(request.Days, days, TextRules.Day, "days");
        Children(request.Faqs, faqs, TextRules.Faq, "faqs");
        Children(request.Attractions, attractions, TextRules.Attraction, "attractions");
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);

        var slugs = await store.SlugsAsync(type, [id], ct);
        var currentSlug = slugs.FirstOrDefault(s => s.Locale == locale && s.IsCurrent)?.Value;
        var slug = TextRules.Blank(request.Slug)?.ToLowerInvariant()
            ?? currentSlug
            ?? (texts.Heading is { } heading ? await store.FreeSlugAsync(type, locale, heading, id, ct) : null);

        if (status == TranslationStatus.Reviewed)
        {
            Texts After(Guid child, Dictionary<string, Texts> existing) => childTexts.GetValueOrDefault(child) ?? existing.GetValueOrDefault(locale) ?? new Texts();
            if (texts.Heading is null) errors[type == CatalogTypes.Tour ? "texts.title" : "texts.name"] = ["Needed before it can be marked reviewed."];
            if (texts.Summary is null) errors["texts.summary"] = ["Needed before it can be marked reviewed."];
            if (slug is null) errors["slug"] = ["Needed before it can be marked reviewed."];
            foreach (var day in (record as Tour)?.Itinerary ?? [])
            {
                var t = After(day.Id, day.Translations);
                if (t.Title is null || t.Description is null) errors[$"days.{day.Id}"] = [$"Day {day.DayNumber} needs a title and description in this language."];
            }
            foreach (var faq in (record as Tour)?.Faqs ?? [])
            {
                var t = After(faq.Id, faq.Translations);
                if (t.Question is null || t.Answer is null) errors[$"faqs.{faq.Id}"] = [$"Question {faq.Position + 1} needs a question and answer in this language."];
            }
            foreach (var a in (record as Destination)?.Attractions ?? [])
                if (After(a.Id, a.Translations).Name is null) errors[$"attractions.{a.Id}"] = ["Every attraction needs a name in this language."];
            if (errors.Count > 0) return ApiResults.Validation("Before marking it reviewed, fill in what's highlighted.", errors);
        }

        var slugChanged = false;
        if (slug is not null)
        {
            var (problem, _, changed) = await store.SetSlugAsync(caller.UserId, type, record, locale, slug, ct);
            if (problem is not null) return ApiResults.Validation(problem, new Dictionary<string, string[]> { ["slug"] = [problem] });
            slugChanged = changed;
        }

        var previous = TextRules.StatusOf(record.Translations, locale);
        record.Translations = RecordEdits.With(record.Translations, locale, texts);
        foreach (var day in (record as Tour)?.Itinerary ?? []) if (childTexts.TryGetValue(day.Id, out var t)) day.Translations = RecordEdits.With(day.Translations, locale, t);
        foreach (var faq in (record as Tour)?.Faqs ?? []) if (childTexts.TryGetValue(faq.Id, out var t)) faq.Translations = RecordEdits.With(faq.Translations, locale, t);
        foreach (var a in (record as Destination)?.Attractions ?? []) if (childTexts.TryGetValue(a.Id, out var t)) a.Translations = RecordEdits.With(a.Translations, locale, t);
        record.UpdatedAtUtc = clock.GetUtcNow();

        store.Db.Audit(caller.UserId, CatalogAuditActions.For(type, Verb.TranslationChanged), CatalogTypes.AuditEntity(type), id.ToString(),
            AuditEntries.Details(new { locale, status, previousStatus = previous, slug = slugChanged ? slug : null }));
        if (record.Status == RecordStatus.Published) store.Changed(type, id);
        return await saver.SaveAsync(type, record, status == TranslationStatus.Reviewed ? "Saved and marked reviewed." : "Saved as a draft.", ct);
    }

    public async Task<IResult> PublishAsync(Caller caller, string type, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(CatalogPermissionCodes.Publish)) return ApiResults.Forbidden();
        var record = await store.FindAsync(type, id, tracking: true, ct);
        if (record is null) return ApiResults.NotFound(CatalogStore.NotFound(type));
        if (record.Status == RecordStatus.Published) return ApiResults.Ok(await views.DetailAsync(type, record, ct), "Already published.");
        if (record.Status == RecordStatus.Archived) return ApiResults.Conflict($"This {type} is archived. Restore it before publishing.");
        var check = await checks.CheckAsync(type, record, null, ct);
        if (!check.Ready)
            return ApiResults.Validation($"This {type} isn't ready to publish yet.", check.Problems.ToDictionary(p => p.Code, p => new[] { p.Message }));
        var now = clock.GetUtcNow();
        record.Status = RecordStatus.Published;
        record.PublishedAtUtc = now;
        record.UpdatedAtUtc = now;
        store.Db.Audit(caller.UserId, CatalogAuditActions.For(type, Verb.Published), CatalogTypes.AuditEntity(type), id.ToString());
        store.Changed(type, id);
        return await saver.SaveAsync(type, record, "Published.", ct);
    }

    public async Task<IResult> UnpublishAsync(Caller caller, string type, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(CatalogPermissionCodes.Publish)) return ApiResults.Forbidden();
        var record = await store.FindAsync(type, id, tracking: true, ct);
        if (record is null) return ApiResults.NotFound(CatalogStore.NotFound(type));
        if (record.Status != RecordStatus.Published) return ApiResults.Ok(await views.DetailAsync(type, record, ct), "It isn't on the site.");
        record.Status = RecordStatus.Draft;
        record.UpdatedAtUtc = clock.GetUtcNow();
        store.Db.Audit(caller.UserId, CatalogAuditActions.For(type, Verb.Unpublished), CatalogTypes.AuditEntity(type), id.ToString());
        store.Changed(type, id);
        return await saver.SaveAsync(type, record, "Taken off the site. It's a draft again.", ct);
    }

    public async Task<IResult> ArchiveAsync(Caller caller, string type, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(CatalogPermissionCodes.Publish)) return ApiResults.Forbidden();
        var record = await store.FindAsync(type, id, tracking: true, ct);
        if (record is null) return ApiResults.NotFound(CatalogStore.NotFound(type));
        if (record.Status == RecordStatus.Archived) return ApiResults.Ok(await views.DetailAsync(type, record, ct), "Already archived.");
        if (type == CatalogTypes.Destination)
        {
            var db = store.Db;
            var users = await db.Tours.AsNoTracking()
                .Where(t => t.Status == RecordStatus.Published && db.TourDestinations.Any(td => td.TourId == t.Id && td.DestinationId == id))
                .Select(t => t.Code).OrderBy(c => c).ToListAsync(ct);
            if (users.Count > 0) return ApiResults.Conflict($"Published tours go there ({string.Join(", ", users)}). Take it out of those tours first.");
        }
        var wasPublished = record.Status == RecordStatus.Published;
        record.Status = RecordStatus.Archived;
        record.UpdatedAtUtc = clock.GetUtcNow();
        store.Db.Audit(caller.UserId, CatalogAuditActions.For(type, Verb.Archived), CatalogTypes.AuditEntity(type), id.ToString(), AuditEntries.Details(new { wasPublished }));
        if (wasPublished) store.Changed(type, id);
        return await saver.SaveAsync(type, record, wasPublished ? "Archived. Its address now redirects to the closest live page." : "Archived.", ct);
    }

    public async Task<IResult> RestoreAsync(Caller caller, string type, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(CatalogPermissionCodes.Publish)) return ApiResults.Forbidden();
        var record = await store.FindAsync(type, id, tracking: true, ct);
        if (record is null) return ApiResults.NotFound(CatalogStore.NotFound(type));
        if (record.Status != RecordStatus.Archived) return ApiResults.Ok(await views.DetailAsync(type, record, ct), "It isn't archived.");
        record.Status = RecordStatus.Draft;
        record.UpdatedAtUtc = clock.GetUtcNow();
        store.Db.Audit(caller.UserId, CatalogAuditActions.For(type, Verb.Restored), CatalogTypes.AuditEntity(type), id.ToString());
        store.Changed(type, id);
        return await saver.SaveAsync(type, record, "Restored as a draft.", ct);
    }

    private async Task<string> FreeTourCodeAsync(CancellationToken ct)
    {
        var codes = await store.Db.Tours.AsNoTracking().Select(t => t.Code).ToListAsync(ct);
        for (var n = codes.Count + 1; ; n++)
            if (!codes.Contains($"LW-{n:D2}")) return $"LW-{n:D2}";
    }
}
