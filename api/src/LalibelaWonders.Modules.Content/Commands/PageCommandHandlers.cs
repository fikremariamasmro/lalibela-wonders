using LalibelaWonders.Modules.Content.Contracts;
using LalibelaWonders.Modules.Content.Infrastructure;
using LalibelaWonders.Modules.Content.Persistence.Entities;
using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Catalog;
using LalibelaWonders.Shared.Contracts;
using LalibelaWonders.Shared.Localization;
using LalibelaWonders.Shared.Media;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace LalibelaWonders.Modules.Content.Commands;

/// <summary>Pages of the three sites: create, structure, one locale's texts and address, and publishing
/// (docs/modules/content/workflows.md).</summary>
internal sealed class PageCommandHandlers(ContentStore store, ContentViews views, IMediaLookup media, ICatalogLookup catalog)
{
    private const string Entity = "content_page";

    public async Task<IResult> CreateAsync(Caller caller, CreatePageRequest request, CancellationToken ct)
    {
        if (!caller.HasPermission(ContentPermissionCodes.Edit)) return ApiResults.Forbidden();
        var errors = new Dictionary<string, string[]>();
        if (!ContentSites.IsSite(request.Site)) errors["site"] = ["The site is travel, shop or news."];
        if (request.Kind is null || !PageKinds.All.Contains(request.Kind)) errors["kind"] = ["The kind is standard, faq, legal or guide."];
        else if (request.Kind == PageKinds.Guide && request.Site != ContentSites.Travel) errors["kind"] = ["Guide pages belong to the tours site."];
        var title = TextRules.Blank(request.Title);
        if (title is null) errors["title"] = ["Write the English title."];
        else if (title.Length > 120) errors["title"] = ["At most 120 characters."];
        var key = TextRules.Blank(request.Key)?.ToLowerInvariant();
        if (key is not null && !PageKeys.All.Contains(key)) errors["key"] = [$"The key is one of {string.Join(", ", PageKeys.All)}."];
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);

        var db = store.Db;
        if (key is not null && await db.Pages.AnyAsync(p => p.Site == request.Site && p.Key == key, ct))
            return ApiResults.Conflict($"This site already has its {key} page.");
        var now = store.Now;
        var page = new Page
        {
            Id = Guid.CreateVersion7(), Site = request.Site!, Kind = request.Kind!, Key = key,
            Placement = key is "about" or "contact" ? PagePlacements.Header : key is not null ? PagePlacements.Footer : PagePlacements.None,
            Translations = new() { [Locales.Default] = new Texts { Status = TranslationStatus.Draft, Title = title } },
            CreatedAtUtc = now, UpdatedAtUtc = now,
        };
        db.Pages.Add(page);
        var slug = await store.FreeSlugAsync(page.Site, Locales.Default, title, null, ct);
        db.PageSlugs.Add(new PageSlug { Id = Guid.CreateVersion7(), PageId = page.Id, Site = page.Site, Locale = Locales.Default, Value = slug, IsCurrent = true, CreatedAtUtc = now });
        db.Audit(caller.UserId, ContentAuditActions.PageCreated, Entity, page.Id.ToString(), AuditEntries.Details(new { page.Site, page.Kind, key, slug }));
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            return ApiResults.Conflict("Another page was created with the same key or address at the same moment. Try again.");
        }
        db.ChangeTracker.Clear();
        return ApiResults.Created(await views.DetailAsync((await store.FindAsync(page.Site, page.Id, false, ct))!, ct), "Created. Write it and mark English reviewed when it's ready.");
    }

    public async Task<IResult> SaveStructureAsync(Caller caller, Guid id, PageStructureRequest request, CancellationToken ct)
    {
        if (!caller.HasPermission(ContentPermissionCodes.Edit)) return ApiResults.Forbidden();
        var page = await store.FindAnySiteAsync(id, tracking: true, ct);
        if (page is null) return ApiResults.NotFound(ContentStore.NotFound);
        if (ContentStore.Guard(page, request.Version) is { } refused) return refused;

        var errors = new Dictionary<string, string[]>();
        if (request.Placement is null || !PagePlacements.All.Contains(request.Placement)) errors["placement"] = ["The placement is header, footer or none."];
        if (request.SortOrder is < 0 or > 1000) errors["sortOrder"] = ["Between 0 and 1000."];
        var faqs = request.Faqs ?? [];
        if (faqs.Count > 0 && page.Kind is not (PageKinds.Faq or PageKinds.Guide)) errors["faqs"] = ["Only FAQ and guide pages have questions."];
        if (faqs.Count > TextRules.MaxFaqs) errors["faqs"] = [$"At most {TextRules.MaxFaqs} questions."];
        var ownFaqs = page.Faqs.Select(f => f.Id).ToHashSet();
        if (faqs.Any(f => f.Id is { } fid && !ownFaqs.Contains(fid))) errors["faqs"] = ["A question isn't one of this page's."];
        var links = (request.Links ?? []).DistinctBy(l => l.EntityId).ToList();
        if (links.Count > 0 && page.Kind != PageKinds.Guide) errors["links"] = ["Only guide pages link to tours and destinations."];
        if (links.Count > TextRules.MaxLinks) errors["links"] = [$"At most {TextRules.MaxLinks} links."];
        if (links.Count > 0 && links.All(l => l.EntityType is "tour" or "destination"))
        {
            var found = await catalog.FindAsync([.. links.Select(l => l.EntityId)], ct);
            if (links.Any(l => found.GetValueOrDefault(l.EntityId)?.Type != l.EntityType)) errors["links"] = ["A linked tour or destination doesn't exist."];
        }
        else if (links.Count > 0) errors["links"] = ["Links are to a tour or a destination."];
        if (request.CoverImageId is { } cover)
        {
            var image = (await media.FindAsync([cover], ct)).GetValueOrDefault(cover);
            if (image is null) errors["coverImageId"] = ["That photo doesn't exist."];
            else if (image.Scope != page.Site) errors["coverImageId"] = ["Choose a photo from this site's own Photos."];
        }
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);

        // Questions: kept ones are renumbered, new ones added (and added explicitly: client-made ids), missing ones removed.
        var added = false;
        var keep = new List<PageFaq>();
        for (var i = 0; i < faqs.Count; i++)
        {
            if (faqs[i].Id is { } existingId) { var faq = page.Faqs.First(f => f.Id == existingId); faq.Position = i; keep.Add(faq); }
            else { var faq = new PageFaq { Id = Guid.CreateVersion7(), PageId = page.Id, Position = i }; store.Db.PageFaqs.Add(faq); keep.Add(faq); added = true; }
        }
        foreach (var gone in page.Faqs.Where(f => !keep.Contains(f)).ToList()) store.Db.PageFaqs.Remove(gone);
        foreach (var gone in page.Links.ToList()) store.Db.PageLinks.Remove(gone);
        for (var i = 0; i < links.Count; i++)
            store.Db.PageLinks.Add(new PageLink { PageId = page.Id, EntityType = links[i].EntityType!, EntityId = links[i].EntityId, Position = i });

        page.CoverImageId = request.CoverImageId;
        page.Placement = request.Placement!;
        page.SortOrder = request.SortOrder;
        var backToDraft = added ? TextRules.BackToDraft(page) : [];
        page.UpdatedAtUtc = store.Now;
        store.Db.Audit(caller.UserId, ContentAuditActions.PageChanged, Entity, page.Id.ToString(),
            AuditEntries.Details(new { page.CoverImageId, page.Placement, page.SortOrder, faqs = faqs.Count, links = links.Count, backToDraft }));
        if (page.Status == PageStatus.Published) store.PageChanged(page);
        return await SaveAsync(page, backToDraft.Count > 0 ? "Saved. A new question needs translating, so reviewed languages are drafts again." : "Saved.", ct);
    }

    public async Task<IResult> SaveTranslationAsync(Caller caller, Guid id, string locale, PageTranslationRequest request, CancellationToken ct)
    {
        if (!caller.HasPermission(ContentPermissionCodes.Edit)) return ApiResults.Forbidden();
        if (!Locales.IsLaunch(locale)) return ApiResults.Validation($"Texts are written in {string.Join(", ", Locales.Launch)}.");
        var page = await store.FindAnySiteAsync(id, tracking: true, ct);
        if (page is null) return ApiResults.NotFound(ContentStore.NotFound);
        if (ContentStore.Guard(page, request.Version) is { } refused) return refused;
        var status = request.Status ?? TranslationStatus.Draft;
        if (status is not (TranslationStatus.Draft or TranslationStatus.Reviewed)) return ApiResults.Validation("The status is draft or reviewed.");

        var errors = new Dictionary<string, string[]>();
        var texts = TextRules.Clean(request.Texts, TextRules.ForPage(page.Kind), "texts.", errors);
        var faqTexts = new Dictionary<Guid, Texts>();
        foreach (var f in request.Faqs ?? [])
        {
            if (page.Faqs.All(x => x.Id != f.Id)) { errors[$"faqs.{f.Id}"] = ["That isn't one of this page's questions."]; continue; }
            faqTexts[f.Id] = TextRules.Clean(new PageTextsInput { Question = f.Question, Answer = f.Answer }, TextRules.Faq, $"faqs.{f.Id}.", errors);
        }
        if (errors.Count > 0) return ApiResults.Validation("Check the highlighted fields.", errors);

        var slugs = await store.SlugsAsync([id], ct);
        var slug = TextRules.Blank(request.Slug)?.ToLowerInvariant()
            ?? slugs.FirstOrDefault(s => s.Locale == locale && s.IsCurrent)?.Value
            ?? (texts.Title is { } title ? await store.FreeSlugAsync(page.Site, locale, title, id, ct) : null);

        var previous = page.Translations.GetValueOrDefault(locale);
        if (status == TranslationStatus.Reviewed)
        {
            const string needed = "Needed before it can be marked reviewed.";
            if (texts.Title is null) errors["texts.title"] = [needed];
            if (slug is null) errors["slug"] = [needed];
            if (texts.Summary is null && page.Kind != PageKinds.Legal) errors["texts.summary"] = [needed];
            if (texts.Answer is null && page.Kind == PageKinds.Guide) errors["texts.answer"] = [needed];
            if (texts.Body is null && page.Kind != PageKinds.Faq) errors["texts.body"] = [needed];
            foreach (var faq in page.Faqs)
            {
                var t = faqTexts.GetValueOrDefault(faq.Id) ?? faq.Translations.GetValueOrDefault(locale) ?? new Texts();
                if (t.Question is null || t.Answer is null) errors[$"faqs.{faq.Id}"] = [$"Question {faq.Position + 1} needs a question and answer in this language."];
            }
            if (errors.Count > 0) return ApiResults.Validation("Before marking it reviewed, fill in what's highlighted.", errors);
        }

        var slugChanged = false;
        if (slug is not null)
        {
            var (problem, changed) = await store.SetSlugAsync(caller.UserId, page, locale, slug, ct);
            if (problem is not null) return ApiResults.Validation(problem, new Dictionary<string, string[]> { ["slug"] = [problem] });
            slugChanged = changed;
        }

        // "Last updated" on legal pages: when the reviewed text last changed.
        var sameText = previous is not null && previous with { Status = null, ReviewedAtUtc = null } == texts;
        var reviewedAt = status != TranslationStatus.Reviewed ? null
            : previous?.Status == TranslationStatus.Reviewed && sameText ? previous.ReviewedAtUtc : store.Now;
        page.Translations = TextRules.With(page.Translations, locale, texts with { Status = status, ReviewedAtUtc = reviewedAt });
        foreach (var faq in page.Faqs)
            if (faqTexts.TryGetValue(faq.Id, out var t)) faq.Translations = TextRules.With(faq.Translations, locale, t);
        page.UpdatedAtUtc = store.Now;

        store.Db.Audit(caller.UserId, ContentAuditActions.PageTranslationSaved, Entity, id.ToString(),
            AuditEntries.Details(new { locale, status, previousStatus = previous?.Status ?? TranslationStatus.Missing, slug = slugChanged ? slug : null }));
        if (page.Status == PageStatus.Published) store.PageChanged(page);
        return await SaveAsync(page, status == TranslationStatus.Reviewed ? "Saved and marked reviewed." : "Saved as a draft.", ct);
    }

    public async Task<IResult> PublishAsync(Caller caller, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(ContentPermissionCodes.Publish)) return ApiResults.Forbidden();
        var page = await store.FindAnySiteAsync(id, tracking: true, ct);
        if (page is null) return ApiResults.NotFound(ContentStore.NotFound);
        if (page.Status == PageStatus.Published) return ApiResults.Ok(await views.DetailAsync(page, ct), "Already published.");
        if (page.Status == PageStatus.Archived) return ApiResults.Conflict("This page is archived. Restore it before publishing.");
        var check = await views.CheckAsync(page, null, ct);
        if (!check.Ready) return ApiResults.Validation("This page isn't ready to publish yet.", check.Problems.ToDictionary(p => p.Code, p => new[] { p.Message }));
        page.Status = PageStatus.Published;
        page.PublishedAtUtc ??= store.Now;
        page.UpdatedAtUtc = store.Now;
        store.Db.Audit(caller.UserId, ContentAuditActions.PagePublished, Entity, id.ToString(), AuditEntries.Details(new { page.Site }));
        store.PageChanged(page);
        return await SaveAsync(page, "Published.", ct);
    }

    public async Task<IResult> UnpublishAsync(Caller caller, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(ContentPermissionCodes.Publish)) return ApiResults.Forbidden();
        var page = await store.FindAnySiteAsync(id, tracking: true, ct);
        if (page is null) return ApiResults.NotFound(ContentStore.NotFound);
        if (page.Status != PageStatus.Published) return ApiResults.Ok(await views.DetailAsync(page, ct), "It isn't on the site.");
        // The site links to keyed pages by itself (footer, booking form): only someone who may change the site's settings takes one down.
        if (page.Key is not null && !caller.HasPermission(ContentPermissionCodes.SettingsManage))
            return ApiResults.Forbidden($"The site links to its {page.Key} page by itself. Ask an Admin to take it off the site.");
        page.Status = PageStatus.Draft;
        page.UpdatedAtUtc = store.Now;
        store.Db.Audit(caller.UserId, ContentAuditActions.PageUnpublished, Entity, id.ToString(), AuditEntries.Details(new { page.Site }));
        store.PageChanged(page);
        return await SaveAsync(page, "Taken off the site. It's a draft again.", ct);
    }

    public async Task<IResult> ArchiveAsync(Caller caller, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(ContentPermissionCodes.Publish)) return ApiResults.Forbidden();
        var page = await store.FindAnySiteAsync(id, tracking: true, ct);
        if (page is null) return ApiResults.NotFound(ContentStore.NotFound);
        if (page.Status == PageStatus.Archived) return ApiResults.Ok(await views.DetailAsync(page, ct), "Already archived.");
        if (page.Key is not null) return ApiResults.Conflict($"The site links to its {page.Key} page by itself, so it can't be archived.");
        var wasPublished = page.Status == PageStatus.Published;
        page.Status = PageStatus.Archived;
        page.UpdatedAtUtc = store.Now;
        store.Db.Audit(caller.UserId, ContentAuditActions.PageArchived, Entity, id.ToString(), AuditEntries.Details(new { page.Site, wasPublished }));
        if (wasPublished) store.PageChanged(page);
        return await SaveAsync(page, wasPublished ? "Archived. Its address now leads to the site's home page." : "Archived.", ct);
    }

    public async Task<IResult> RestoreAsync(Caller caller, Guid id, CancellationToken ct)
    {
        if (!caller.HasPermission(ContentPermissionCodes.Publish)) return ApiResults.Forbidden();
        var page = await store.FindAnySiteAsync(id, tracking: true, ct);
        if (page is null) return ApiResults.NotFound(ContentStore.NotFound);
        if (page.Status != PageStatus.Archived) return ApiResults.Ok(await views.DetailAsync(page, ct), "It isn't archived.");
        page.Status = PageStatus.Draft;
        page.UpdatedAtUtc = store.Now;
        store.Db.Audit(caller.UserId, ContentAuditActions.PageRestored, Entity, id.ToString(), AuditEntries.Details(new { page.Site }));
        store.PageChanged(page);
        return await SaveAsync(page, "Restored as a draft.", ct);
    }

    /// <summary>Saves and answers with the page as it now is; a stale or racing save is 409.</summary>
    private async Task<IResult> SaveAsync(Page page, string message, CancellationToken ct)
    {
        try
        {
            await store.Db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return ApiResults.Conflict(ContentStore.Stale);
        }
        catch (DbUpdateException)
        {
            return ApiResults.Conflict("Someone else saved a conflicting change to this page at the same moment. Reload it and try again.");
        }
        store.Db.ChangeTracker.Clear();
        return ApiResults.Ok(await views.DetailAsync((await store.FindAsync(page.Site, page.Id, false, ct))!, ct), message);
    }
}
