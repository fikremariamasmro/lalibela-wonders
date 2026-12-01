using LalibelaWonders.Shared.Audit;
using LalibelaWonders.Shared.Auth;

namespace LalibelaWonders.Modules.Content;

public static class ContentPermissionCodes
{
    public const string View = "content.view";
    public const string Edit = "content.edit";
    public const string Publish = "content.publish";
    public const string SettingsManage = "content.settings.manage";
    public const string RedirectsManage = "content.redirects.manage";
}

internal sealed class ContentPermissions : IPermissionCatalog
{
    public IEnumerable<PermissionDefinition> Permissions =>
    [
        new(ContentPermissionCodes.View, "See the sites' pages, settings and redirects, drafts included", false,
            Roles.Editor, Roles.BookingsManager, Roles.ShopManager, Roles.Guide),
        new(ContentPermissionCodes.Edit, "Write and translate pages, their questions, covers and links", false, Roles.Editor),
        new(ContentPermissionCodes.Publish, "Publish, unpublish, archive and restore pages", false, Roles.Editor),
        new(ContentPermissionCodes.SettingsManage, "Change a site's contact details, address, hours and social links", true),
        new(ContentPermissionCodes.RedirectsManage, "Add, change and remove redirects", true),
    ];
}

/// <summary>The three businesses, each on its own site (docs/modules/content/README.md#sites). Same values as Media's scope.</summary>
public static class ContentSites
{
    public const string Travel = "travel";
    public const string Shop = "shop";
    public const string News = "news";

    public static readonly IReadOnlyList<string> All = [Travel, Shop, News];
    public static bool IsSite(string? site) => site is not null && All.Contains(site);
}

public static class PageKinds
{
    public const string Standard = "standard";
    public const string Faq = "faq";
    public const string Legal = "legal";
    public const string Guide = "guide";

    public static readonly IReadOnlyList<string> All = [Standard, Faq, Legal, Guide];
}

/// <summary>Pages a site links to by itself, found by key so a changed address never breaks them.</summary>
public static class PageKeys
{
    public static readonly IReadOnlyList<string> All = ["about", "contact", "faq", "privacy", "terms", "booking-terms", "cookies"];
}

public static class PagePlacements
{
    public const string Header = "header";
    public const string Footer = "footer";
    public const string None = "none";

    public static readonly IReadOnlyList<string> All = [Header, Footer, None];
}

public static class PageStatus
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

public static class RedirectSources
{
    public const string Manual = "manual";
    public const string V1 = "v1";
}

public static class ContentAuditActions
{
    public const string PageCreated = "content.page.created";
    public const string PageChanged = "content.page.changed";
    public const string PageTranslationSaved = "content.page.translation_saved";
    public const string PageSlugChanged = "content.page.slug_changed";
    public const string PagePublished = "content.page.published";
    public const string PageUnpublished = "content.page.unpublished";
    public const string PageArchived = "content.page.archived";
    public const string PageRestored = "content.page.restored";
    public const string SettingsChanged = "content.settings.changed";
    public const string RedirectCreated = "content.redirect.created";
    public const string RedirectChanged = "content.redirect.changed";
    public const string RedirectDeleted = "content.redirect.deleted";
}

internal sealed class ContentAuditCatalog : IAuditActionCatalog
{
    public IEnumerable<AuditActionDefinition> Actions =>
    [
        new(ContentAuditActions.PageCreated, "Created a page", AuditOutcome.Success),
        new(ContentAuditActions.PageChanged, "Changed a page's cover, placement, questions or links", AuditOutcome.Change),
        new(ContentAuditActions.PageTranslationSaved, "Changed a page's texts in one language", AuditOutcome.Change),
        new(ContentAuditActions.PageSlugChanged, "Changed a page's address in one language (the old one redirects)", AuditOutcome.Change),
        new(ContentAuditActions.PagePublished, "Published a page", AuditOutcome.Success),
        new(ContentAuditActions.PageUnpublished, "Took a page off the site", AuditOutcome.Warning),
        new(ContentAuditActions.PageArchived, "Archived a page", AuditOutcome.Warning),
        new(ContentAuditActions.PageRestored, "Restored an archived page to draft", AuditOutcome.Success),
        new(ContentAuditActions.SettingsChanged, "Changed how a site's business is reached", AuditOutcome.Change),
        new(ContentAuditActions.RedirectCreated, "Added a redirect", AuditOutcome.Success),
        new(ContentAuditActions.RedirectChanged, "Changed a redirect", AuditOutcome.Change),
        new(ContentAuditActions.RedirectDeleted, "Removed a redirect", AuditOutcome.Warning),
    ];
}

/// <summary>Outbox message types Content owns.</summary>
public static class ContentMessages
{
    /// <summary>Something a site shows changed. Payload: <c>{ site, tags }</c>; the worker asks the public apps to revalidate the tags.</summary>
    public const string Changed = "content.changed";
}
