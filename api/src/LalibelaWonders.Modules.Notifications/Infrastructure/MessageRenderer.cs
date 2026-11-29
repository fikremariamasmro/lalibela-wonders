using System.Net;
using System.Text;
using LalibelaWonders.Shared.Notifications;

namespace LalibelaWonders.Modules.Notifications.Infrastructure;

public sealed record RenderedMessage(string Subject, string Title, string Summary, string Text, string Html, string? Link);

/// <summary>Fills an event's texts with its fields and wraps email in the branded layout. Field
/// values are HTML-encoded in the HTML part; a missing field renders empty.</summary>
internal sealed class MessageRenderer(NotificationOptions options)
{
    public RenderedMessage Render(NotificationEventDefinition definition, NotificationTexts texts, IReadOnlyDictionary<string, string> fields)
    {
        string Fill(string template, bool html) => EventCatalog.Placeholder().Replace(template, m =>
        {
            var value = fields.GetValueOrDefault(m.Groups[1].Value) ?? "";
            return html ? WebUtility.HtmlEncode(value) : value;
        });

        var link = definition.LinkField is { } field && fields.TryGetValue(field, out var url) && IsHttpUrl(url) ? url : null;
        var paragraphs = texts.Body.Replace("\r\n", "\n").Split("\n\n", StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        var subject = Fill(texts.Subject, html: false);
        var title = Fill(texts.Title, html: false);
        var textParagraphs = paragraphs.Select(p => Fill(p, html: false)).ToList();
        var summary = textParagraphs.FirstOrDefault() ?? "";

        var text = new StringBuilder();
        foreach (var p in textParagraphs) text.Append(p).Append("\n\n");
        if (link is not null) text.Append(texts.ActionLabel is { } label ? $"{Fill(label, false)}: {link}\n\n" : $"{link}\n\n");
        text.Append("— \nLalibela Wonders\n").Append(options.FooterAddress).Append('\n').Append(options.WebPublicUrl).Append('\n');

        var html = EmailLayout.Html(
            Fill(texts.Title, html: true),
            paragraphs.Select(p => Fill(p, html: true).Replace("\n", "<br>", StringComparison.Ordinal)),
            link is null ? null : (WebUtility.HtmlEncode(link), texts.ActionLabel is { } a ? Fill(a, html: true) : WebUtility.HtmlEncode(link)),
            WebUtility.HtmlEncode(options.FooterAddress),
            WebUtility.HtmlEncode(options.WebPublicUrl));

        return new RenderedMessage(subject, title, summary, text.ToString(), html, link);
    }

    private static bool IsHttpUrl(string value) => Uri.TryCreate(value, UriKind.Absolute, out var uri) && (uri.Scheme == Uri.UriSchemeHttps || uri.Scheme == Uri.UriSchemeHttp);
}

/// <summary>The one branded email layout: inline styles and tables, because email clients ignore stylesheets.</summary>
internal static class EmailLayout
{
    public static string Html(string title, IEnumerable<string> paragraphs, (string Href, string Label)? action, string footerAddress, string siteUrl)
    {
        var body = new StringBuilder();
        foreach (var p in paragraphs) body.Append($"<p style=\"margin:0 0 16px;font-size:16px;line-height:1.6;color:#1A1A1A\">{p}</p>");
        if (action is { } a)
            body.Append($"<p style=\"margin:24px 0\"><a href=\"{a.Href}\" style=\"display:inline-block;background:#E0A106;color:#1A1A1A;font-weight:700;text-decoration:none;padding:12px 24px;border-radius:999px\">{a.Label}</a></p>")
                .Append($"<p style=\"margin:0 0 16px;font-size:13px;line-height:1.5;color:#5C5148\">{a.Href}</p>");
        return $"""
            <!doctype html>
            <html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>{title}</title></head>
            <body style="margin:0;background:#FDFBF7;font-family:'Open Sans',Arial,sans-serif">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FDFBF7;padding:24px 12px"><tr><td align="center">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border:1px solid #E8DDD0;border-radius:16px;overflow:hidden">
            <tr><td style="background:#6B4F3A;padding:20px 28px;font-family:Georgia,serif;font-size:22px;font-weight:700;color:#FFFFFF">Lalibela Wonders</td></tr>
            <tr><td style="padding:28px">
            <h1 style="margin:0 0 20px;font-family:Georgia,serif;font-size:24px;line-height:1.3;color:#4F3A2A">{title}</h1>
            {body}
            </td></tr>
            <tr><td style="padding:20px 28px;border-top:1px solid #E8DDD0;font-size:12px;line-height:1.6;color:#5C5148">{footerAddress}<br><a href="{siteUrl}" style="color:#6B4F3A">{siteUrl}</a></td></tr>
            </table></td></tr></table></body></html>
            """;
    }
}
