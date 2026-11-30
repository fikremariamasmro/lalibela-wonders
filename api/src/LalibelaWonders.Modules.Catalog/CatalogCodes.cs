using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;

namespace LalibelaWonders.Modules.Catalog;

public static class CatalogPermissionCodes
{
    public const string View = "catalog.view";
    public const string Edit = "catalog.edit";
    public const string Publish = "catalog.publish";
    public const string PricesManage = "catalog.prices.manage";
    public const string DeparturesManage = "catalog.departures.manage";
}

internal sealed class CatalogPermissions : IPermissionCatalog
{
    public IEnumerable<PermissionDefinition> Permissions =>
    [
        new(CatalogPermissionCodes.View, "See tours, destinations, festivals and departures, drafts included", false,
            Roles.Editor, Roles.BookingsManager, Roles.ShopManager, Roles.Guide),
        new(CatalogPermissionCodes.Edit, "Write and translate tours, destinations and festivals, their itineraries, FAQs, images and festival dates", false, Roles.Editor),
        new(CatalogPermissionCodes.Publish, "Publish, unpublish, archive and restore tours, destinations and festivals", false, Roles.Editor),
        new(CatalogPermissionCodes.PricesManage, "Set tour prices, price on request, single supplement and deposit", true, Roles.BookingsManager),
        new(CatalogPermissionCodes.DeparturesManage, "Add departures and change their seats, price and status", true, Roles.BookingsManager),
    ];
}

/// <summary>The three record types with their own pages. Also the slug and audit entity types.</summary>
public static class CatalogTypes
{
    public const string Tour = "tour";
    public const string Destination = "destination";
    public const string Festival = "festival";

    public static readonly IReadOnlyList<string> All = [Tour, Destination, Festival];

    /// <summary>The route segment: <c>/tours</c>, <c>/destinations</c>, <c>/festivals</c>.</summary>
    public static string Plural(string type) => type + "s";

    public static string? FromPlural(string segment) => All.FirstOrDefault(t => Plural(t) == segment);

    /// <summary>The entity type audit rows name: <c>catalog_tour</c>.</summary>
    public static string AuditEntity(string type) => "catalog_" + type;
}

public static class CatalogAuditActions
{
    public const string TourCreated = "catalog.tour.created";
    public const string TourStructureChanged = "catalog.tour.structure_changed";
    public const string TourTranslationChanged = "catalog.tour.translation_changed";
    public const string TourPublished = "catalog.tour.published";
    public const string TourUnpublished = "catalog.tour.unpublished";
    public const string TourArchived = "catalog.tour.archived";
    public const string TourRestored = "catalog.tour.restored";

    public const string DestinationCreated = "catalog.destination.created";
    public const string DestinationStructureChanged = "catalog.destination.structure_changed";
    public const string DestinationTranslationChanged = "catalog.destination.translation_changed";
    public const string DestinationPublished = "catalog.destination.published";
    public const string DestinationUnpublished = "catalog.destination.unpublished";
    public const string DestinationArchived = "catalog.destination.archived";
    public const string DestinationRestored = "catalog.destination.restored";

    public const string FestivalCreated = "catalog.festival.created";
    public const string FestivalStructureChanged = "catalog.festival.structure_changed";
    public const string FestivalTranslationChanged = "catalog.festival.translation_changed";
    public const string FestivalPublished = "catalog.festival.published";
    public const string FestivalUnpublished = "catalog.festival.unpublished";
    public const string FestivalArchived = "catalog.festival.archived";
    public const string FestivalRestored = "catalog.festival.restored";

    public const string SlugChanged = "catalog.slug.changed";
    public const string PricesChanged = "catalog.tour.prices_changed";
    public const string DepartureCreated = "catalog.departure.created";
    public const string DepartureChanged = "catalog.departure.changed";
    public const string DepartureCancelled = "catalog.departure.cancelled";
    public const string FestivalDateOverridden = "catalog.festival.date_overridden";
    public const string FestivalDateOverrideRemoved = "catalog.festival.date_override_removed";

    public enum Verb { Created, StructureChanged, TranslationChanged, Published, Unpublished, Archived, Restored }

    /// <summary>The constant for a record type and what happened to it.</summary>
    public static string For(string type, Verb verb) => (type, verb) switch
    {
        (CatalogTypes.Tour, Verb.Created) => TourCreated,
        (CatalogTypes.Tour, Verb.StructureChanged) => TourStructureChanged,
        (CatalogTypes.Tour, Verb.TranslationChanged) => TourTranslationChanged,
        (CatalogTypes.Tour, Verb.Published) => TourPublished,
        (CatalogTypes.Tour, Verb.Unpublished) => TourUnpublished,
        (CatalogTypes.Tour, Verb.Archived) => TourArchived,
        (CatalogTypes.Tour, Verb.Restored) => TourRestored,
        (CatalogTypes.Destination, Verb.Created) => DestinationCreated,
        (CatalogTypes.Destination, Verb.StructureChanged) => DestinationStructureChanged,
        (CatalogTypes.Destination, Verb.TranslationChanged) => DestinationTranslationChanged,
        (CatalogTypes.Destination, Verb.Published) => DestinationPublished,
        (CatalogTypes.Destination, Verb.Unpublished) => DestinationUnpublished,
        (CatalogTypes.Destination, Verb.Archived) => DestinationArchived,
        (CatalogTypes.Destination, Verb.Restored) => DestinationRestored,
        (CatalogTypes.Festival, Verb.Created) => FestivalCreated,
        (CatalogTypes.Festival, Verb.StructureChanged) => FestivalStructureChanged,
        (CatalogTypes.Festival, Verb.TranslationChanged) => FestivalTranslationChanged,
        (CatalogTypes.Festival, Verb.Published) => FestivalPublished,
        (CatalogTypes.Festival, Verb.Unpublished) => FestivalUnpublished,
        (CatalogTypes.Festival, Verb.Archived) => FestivalArchived,
        (CatalogTypes.Festival, Verb.Restored) => FestivalRestored,
        _ => throw new ArgumentOutOfRangeException(nameof(type), $"No audit action for {type} {verb}."),
    };
}

internal sealed class CatalogAuditCatalog : IAuditActionCatalog
{
    public IEnumerable<AuditActionDefinition> Actions =>
    [
        new(CatalogAuditActions.TourCreated, "Created a tour", AuditOutcome.Success),
        new(CatalogAuditActions.TourStructureChanged, "Changed a tour's structure, links or images", AuditOutcome.Change),
        new(CatalogAuditActions.TourTranslationChanged, "Changed a tour's texts in one language", AuditOutcome.Change),
        new(CatalogAuditActions.TourPublished, "Published a tour", AuditOutcome.Success),
        new(CatalogAuditActions.TourUnpublished, "Took a tour off the site", AuditOutcome.Warning),
        new(CatalogAuditActions.TourArchived, "Archived a tour", AuditOutcome.Warning),
        new(CatalogAuditActions.TourRestored, "Restored an archived tour to draft", AuditOutcome.Success),
        new(CatalogAuditActions.DestinationCreated, "Created a destination", AuditOutcome.Success),
        new(CatalogAuditActions.DestinationStructureChanged, "Changed a destination's structure, links or images", AuditOutcome.Change),
        new(CatalogAuditActions.DestinationTranslationChanged, "Changed a destination's texts in one language", AuditOutcome.Change),
        new(CatalogAuditActions.DestinationPublished, "Published a destination", AuditOutcome.Success),
        new(CatalogAuditActions.DestinationUnpublished, "Took a destination off the site", AuditOutcome.Warning),
        new(CatalogAuditActions.DestinationArchived, "Archived a destination", AuditOutcome.Warning),
        new(CatalogAuditActions.DestinationRestored, "Restored an archived destination to draft", AuditOutcome.Success),
        new(CatalogAuditActions.FestivalCreated, "Created a festival", AuditOutcome.Success),
        new(CatalogAuditActions.FestivalStructureChanged, "Changed a festival's structure, links or images", AuditOutcome.Change),
        new(CatalogAuditActions.FestivalTranslationChanged, "Changed a festival's texts in one language", AuditOutcome.Change),
        new(CatalogAuditActions.FestivalPublished, "Published a festival", AuditOutcome.Success),
        new(CatalogAuditActions.FestivalUnpublished, "Took a festival off the site", AuditOutcome.Warning),
        new(CatalogAuditActions.FestivalArchived, "Archived a festival", AuditOutcome.Warning),
        new(CatalogAuditActions.FestivalRestored, "Restored an archived festival to draft", AuditOutcome.Success),
        new(CatalogAuditActions.SlugChanged, "Changed a page's address in one language (the old one redirects)", AuditOutcome.Change),
        new(CatalogAuditActions.PricesChanged, "Changed a tour's prices, supplement or deposit", AuditOutcome.Change),
        new(CatalogAuditActions.DepartureCreated, "Added a departure", AuditOutcome.Success),
        new(CatalogAuditActions.DepartureChanged, "Changed a departure's seats, price, status or note", AuditOutcome.Change),
        new(CatalogAuditActions.DepartureCancelled, "Cancelled a departure", AuditOutcome.Warning),
        new(CatalogAuditActions.FestivalDateOverridden, "Set a festival's dates for one year", AuditOutcome.Change),
        new(CatalogAuditActions.FestivalDateOverrideRemoved, "Went back to a festival's computed dates for one year", AuditOutcome.Change),
    ];
}

/// <summary>Outbox message types Catalog owns.</summary>
public static class CatalogMessages
{
    /// <summary>Something a public page shows changed. Payload: <c>{ entityType, entityId, tags }</c>; the
    /// worker asks the public apps to revalidate the tags.</summary>
    public const string Changed = "catalog.changed";
}

public static class RecordStatus
{
    public const string Draft = "draft";
    public const string Published = "published";
    public const string Archived = "archived";
}

public static class TranslationStatus
{
    public const string Missing = "missing";
    public const string Draft = "draft";
    public const string Reviewed = "reviewed";
}

public static class TourModes
{
    public const string Private = "private";
    public const string Scheduled = "scheduled";
    public const string Both = "both";

    public static readonly IReadOnlyList<string> All = [Private, Scheduled, Both];
    public static bool SellsPrivately(string mode) => mode is Private or Both;
    public static bool HasDepartures(string mode) => mode is Scheduled or Both;
}

public static class DepartureStatus
{
    public const string Open = "open";
    public const string Guaranteed = "guaranteed";
    public const string Closed = "closed";
    public const string Cancelled = "cancelled";

    public static readonly IReadOnlyList<string> All = [Open, Guaranteed, Closed, Cancelled];
}

public static class FestivalRules
{
    public const string Ethiopian = "ethiopian";
    public const string Easter = "easter";

    public static readonly IReadOnlyList<string> All = [Ethiopian, Easter];
}

/// <summary>Fixed lists the site translates by key.</summary>
public static class CatalogVocabulary
{
    public static readonly IReadOnlyList<string> Themes =
        ["history", "culture", "faith", "festivals", "trekking", "nature", "wildlife", "photography", "adventure", "people"];

    public static readonly IReadOnlyList<string> Difficulties = ["easy", "moderate", "challenging"];

    public static readonly IReadOnlyList<string> Meals = ["breakfast", "lunch", "dinner"];

    public static readonly IReadOnlyList<string> AttractionKinds =
        ["church", "monastery", "castle", "archaeological", "museum", "park", "lake", "mountain", "market", "village", "viewpoint", "other"];
}
