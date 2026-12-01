using LalibelaWonders.Modules.Content.Persistence.Entities;
using LalibelaWonders.Shared.Media;

namespace LalibelaWonders.Modules.Content.Contracts;

// ---- Requests -----------------------------------------------------------------------------------

public sealed record CreatePageRequest(string? Site, string? Kind, string? Title, string? Key);

public sealed record FaqInput(Guid? Id);
public sealed record LinkInput(string? EntityType, Guid EntityId);

public sealed record PageStructureRequest(string? Version, Guid? CoverImageId, string? Placement, int SortOrder, IReadOnlyList<FaqInput>? Faqs, IReadOnlyList<LinkInput>? Links);

public sealed record PageTextsInput
{
    public string? Title { get; init; }
    public string? Summary { get; init; }
    public string? Answer { get; init; }
    public string? Body { get; init; }
    public string? SeoTitle { get; init; }
    public string? SeoDescription { get; init; }
    public string? Question { get; init; }
    public string? Tagline { get; init; }
    public string? HoursNote { get; init; }
}

public sealed record FaqTextsInput(Guid Id, string? Question, string? Answer);

public sealed record PageTranslationRequest(string? Version, string? Status, string? Slug, PageTextsInput? Texts, IReadOnlyList<FaqTextsInput>? Faqs);

public sealed record VersionRequest(string? Version);

public sealed record SettingsTextsInput(string? Tagline, string? HoursNote);

public sealed record SettingsRequest(
    string? Version, string? BusinessName, string? LegalName, string? Phone, string? WhatsApp, string? Email,
    string? Street, string? Town, string? Region, string? Country, string? PostalCode, decimal? Latitude, decimal? Longitude,
    Dictionary<string, DayHours>? OpeningHours, Dictionary<string, string>? Social, Dictionary<string, SettingsTextsInput>? Texts);

/// <summary><paramref name="Source"/>: <c>v1</c> marks a redirect made by the v1 import (on create only); anything else is <c>manual</c>.</summary>
public sealed record RedirectRequest(string? Site, string? From, string? To, int? StatusCode, string? Note, string? Version, string? Source = null);

// ---- Admin responses ----------------------------------------------------------------------------

public sealed record LocaleState(string Status, string? Slug, IReadOnlyList<string> FormerSlugs, DateTimeOffset? ReviewedAtUtc);

public sealed record PageSummary(
    Guid Id, string Site, string Kind, string? Key, string Status, string? Title, string Placement, int SortOrder,
    IReadOnlyDictionary<string, string> Locales, string? Slug, DateTimeOffset UpdatedAtUtc);

public sealed record PageFaqDto(Guid Id, int Position, IReadOnlyDictionary<string, Texts> Translations);
public sealed record PageLinkDto(string EntityType, Guid EntityId, string? Heading, bool Published);
public sealed record PublishProblem(string Code, string Message);
public sealed record PublishCheck(bool Ready, IReadOnlyList<PublishProblem> Problems);

public sealed record PageDetail(
    Guid Id, string Site, string Kind, string? Key, string Status, Guid? CoverImageId, string Placement, int SortOrder,
    IReadOnlyDictionary<string, Texts> Translations, IReadOnlyDictionary<string, LocaleState> Locales,
    IReadOnlyList<PageFaqDto> Faqs, IReadOnlyList<PageLinkDto> Links, PublishCheck Check, string Version,
    DateTimeOffset? PublishedAtUtc, DateTimeOffset UpdatedAtUtc);

public sealed record SettingsDto(
    string Site, string? BusinessName, string? LegalName, string? Phone, string? WhatsApp, string? Email,
    string? Street, string? Town, string? Region, string? Country, string? PostalCode, decimal? Latitude, decimal? Longitude,
    IReadOnlyDictionary<string, DayHours> OpeningHours, IReadOnlyDictionary<string, string> Social,
    IReadOnlyDictionary<string, Texts> Translations, string Version, DateTimeOffset UpdatedAtUtc);

public sealed record RedirectDto(Guid Id, string Site, string From, string To, int StatusCode, string Source, string? Note, string Version, DateTimeOffset UpdatedAtUtc);
public sealed record RedirectPage(IReadOnlyList<RedirectDto> Items, int Total);

// ---- Public responses ---------------------------------------------------------------------------

public sealed record PublicPageSummary(Guid Id, string Kind, string? Key, string Title, string Slug, string? Summary, string Placement, int SortOrder);
public sealed record PublicPages(string Locale, IReadOnlyList<PublicPageSummary> Items);

public sealed record PublicFaq(string Question, string Answer);
public sealed record PublicLink(string Type, string Heading, string Slug);

public sealed record PublicPage(
    Guid Id, string Site, string Kind, string? Key, string Locale, string Title, string? Summary, string? Answer, string? Body,
    string? SeoTitle, string? SeoDescription, DateTimeOffset? ReviewedAtUtc, MediaImage? Cover, IReadOnlyList<PublicFaq> Faqs,
    IReadOnlyList<PublicLink> Links, IReadOnlyDictionary<string, string> Alternates);

/// <summary>A former address: the current one in the same locale, or null for the site's home.</summary>
public sealed record PublicPageMoved(string? Redirect);

public sealed record PublicSettings(
    string Site, string Locale, string? BusinessName, string? LegalName, string? Phone, string? WhatsApp, string? Email,
    string? Street, string? Town, string? Region, string? Country, string? PostalCode, decimal? Latitude, decimal? Longitude,
    IReadOnlyDictionary<string, DayHours> OpeningHours, IReadOnlyDictionary<string, string> Social, string? Tagline, string? HoursNote);

public sealed record ResolvedRedirect(string To, int StatusCode);
