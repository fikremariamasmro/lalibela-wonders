using System.Text.Json.Serialization;

namespace LalibelaWonders.Modules.Content.Persistence.Entities;

/// <summary>One locale's texts for any Content row (docs/modules/content/data-model.md#translations-column).
/// Each row type uses some of the fields; unused ones stay null and aren't stored.</summary>
public sealed record Texts
{
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Status { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public DateTimeOffset? ReviewedAtUtc { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Title { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Summary { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Answer { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Body { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? SeoTitle { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? SeoDescription { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Question { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Tagline { get; init; }
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? HoursNote { get; init; }
}

/// <summary>One page of one site (docs/modules/content/domain-model.md).</summary>
public sealed class Page
{
    public Guid Id { get; set; }
    public string Site { get; set; } = ContentSites.Travel;
    public string Kind { get; set; } = PageKinds.Standard;
    public string? Key { get; set; }
    public Guid? CoverImageId { get; set; }
    public string Placement { get; set; } = PagePlacements.None;
    public int SortOrder { get; set; }
    public string Status { get; set; } = PageStatus.Draft;
    public Dictionary<string, Texts> Translations { get; set; } = [];
    public DateTimeOffset? PublishedAtUtc { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public uint Version { get; set; }

    public List<PageFaq> Faqs { get; set; } = [];
    public List<PageLink> Links { get; set; } = [];
}

public sealed class PageFaq
{
    public Guid Id { get; set; }
    public Guid PageId { get; set; }
    public int Position { get; set; }
    public Dictionary<string, Texts> Translations { get; set; } = [];
}

/// <summary>A tour or destination a guide leads to.</summary>
public sealed class PageLink
{
    public Guid PageId { get; set; }
    public string EntityType { get; set; } = string.Empty;
    public Guid EntityId { get; set; }
    public int Position { get; set; }
}

/// <summary>A page's address in one locale. Former ones (<see cref="IsCurrent"/> false) answer 301.</summary>
public sealed class PageSlug
{
    public Guid Id { get; set; }
    public Guid PageId { get; set; }
    public string Site { get; set; } = string.Empty;
    public string Locale { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public bool IsCurrent { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
}

/// <summary>Opening and closing time of one day, local time ("08:00").</summary>
public sealed record DayHours(string Opens, string Closes);

/// <summary>How one site's business is reached. One row per site, made by the migration.</summary>
public sealed class SiteSettings
{
    public string Site { get; set; } = string.Empty;
    public string? BusinessName { get; set; }
    public string? LegalName { get; set; }
    public string? Phone { get; set; }
    public string? WhatsApp { get; set; }
    public string? Email { get; set; }
    public string? Street { get; set; }
    public string? Town { get; set; }
    public string? Region { get; set; }
    public string? Country { get; set; }
    public string? PostalCode { get; set; }
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public Dictionary<string, DayHours> OpeningHours { get; set; } = [];
    public Dictionary<string, string> Social { get; set; } = [];
    public Dictionary<string, Texts> Translations { get; set; } = [];
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public uint Version { get; set; }
}

/// <summary>An old address of a site that moved.</summary>
public sealed class Redirect
{
    public Guid Id { get; set; }
    public string Site { get; set; } = string.Empty;
    public string FromPath { get; set; } = string.Empty;
    public string To { get; set; } = string.Empty;
    public int StatusCode { get; set; } = 301;
    public string Source { get; set; } = RedirectSources.Manual;
    public string? Note { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public uint Version { get; set; }
}
