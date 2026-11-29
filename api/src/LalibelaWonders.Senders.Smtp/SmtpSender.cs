using System.Net.Sockets;
using LalibelaWonders.Shared.Notifications;
using MailKit;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using MimeKit;

namespace LalibelaWonders.Senders.Smtp;

/// <summary>Email through an SMTP server: Zoho on the servers, Mailpit locally (docs/standards/environments.md).
/// Adapted from BranaPay's SMTP sender. Sends an HTML part with its plain-text alternative.</summary>
public sealed class SmtpSender(SmtpSettings settings) : INotificationSender
{
    public string Channel => NotificationChannels.Email;
    public string Name => "smtp";

    public async Task<ChannelResult> SendAsync(ChannelMessage message, CancellationToken ct)
    {
        MailboxAddress to, from;
        try
        {
            to = MailboxAddress.Parse(message.Address);
            from = new MailboxAddress(settings.FromName, settings.FromAddress);
        }
        catch (ParseException)
        {
            return ChannelResult.Rejected("The recipient or sender isn't a valid email address.");
        }

        var body = new BodyBuilder { TextBody = message.TextBody, HtmlBody = message.HtmlBody };
        var mime = new MimeMessage { Subject = message.Subject ?? "", Body = body.ToMessageBody() };
        mime.From.Add(from);
        mime.To.Add(to);
        if (settings.ReplyTo is { Length: > 0 } replyTo) mime.ReplyTo.Add(MailboxAddress.Parse(replyTo));
        // Lets a bounce or a reply be matched to the delivery.
        mime.Headers.Add("X-LW-Delivery", message.DeliveryId.ToString("N"));

        try
        {
            using var smtp = new SmtpClient { Timeout = 20_000 };
            await smtp.ConnectAsync(settings.Host, settings.Port, settings.StartTls ? SecureSocketOptions.StartTls : SecureSocketOptions.None, ct);
            if (settings.Username is { Length: > 0 } username) await smtp.AuthenticateAsync(username, settings.Password ?? "", ct);
            var response = await smtp.SendAsync(mime, ct);
            await smtp.DisconnectAsync(quit: true, ct);
            return ChannelResult.Sent(Trim(response));
        }
        catch (AuthenticationException ex)
        {
            return ChannelResult.TryAgain(Trim($"The mail server refused the username or password: {ex.Message}"));
        }
        catch (SmtpCommandException ex) when (IsThrottling((int)ex.StatusCode, ex.Message))
        {
            // The server is pushing back on how much we send, not on this message: pause, don't press on.
            return ChannelResult.Throttle(Trim($"{(int)ex.StatusCode} {ex.Message}"));
        }
        catch (SmtpCommandException ex) when (ex.ErrorCode is SmtpErrorCode.RecipientNotAccepted && (int)ex.StatusCode >= 500)
        {
            return ChannelResult.Rejected(Trim($"{(int)ex.StatusCode} {ex.Message}"));
        }
        catch (Exception ex) when (ex is SmtpCommandException or SmtpProtocolException or ServiceNotConnectedException or SocketException or IOException or TimeoutException)
        {
            return ChannelResult.TryAgain(Trim(ex.Message));
        }
    }

    /// <summary>421 and 4.7.x/5.4.6-style answers mean "too much", e.g. Zoho's "Unusual sending activity".</summary>
    public static bool IsThrottling(int status, string message) =>
        status == 421 || message.Contains("unusual sending activity", StringComparison.OrdinalIgnoreCase)
        || message.Contains("rate limit", StringComparison.OrdinalIgnoreCase) || message.Contains("too many", StringComparison.OrdinalIgnoreCase);

    private static string Trim(string value) => value.Length > 300 ? value[..300] : value;
}

public sealed record SmtpSettings(string Host, int Port, bool StartTls, string? Username, string? Password, string FromAddress, string FromName, string? ReplyTo)
{
    public static SmtpSettings? From(IConfiguration configuration)
    {
        var host = configuration["Email:Smtp:Host"];
        var from = configuration["Email:FromAddress"];
        if (string.IsNullOrWhiteSpace(host) || string.IsNullOrWhiteSpace(from)) return null;
        return new SmtpSettings(host, configuration.GetValue("Email:Smtp:Port", 587), configuration.GetValue("Email:Smtp:StartTls", true),
            configuration["Email:Smtp:Username"], configuration["Email:Smtp:Password"], from, configuration["Email:FromName"] ?? "Lalibela Wonders",
            configuration["Email:ReplyTo"]);
    }
}

public static class SmtpSenderRegistration
{
    /// <summary>Registers the sender when the mail server is configured; without it, email deliveries wait.</summary>
    public static IServiceCollection AddSmtpSender(this IServiceCollection services, IConfiguration configuration)
    {
        if (SmtpSettings.From(configuration) is { } settings) services.AddSingleton<INotificationSender>(new SmtpSender(settings));
        return services;
    }
}
