using LalibelaWonders.Modules.Notifications.Infrastructure;
using LalibelaWonders.Senders.Smtp;
using LalibelaWonders.Shared.Configuration;
using LalibelaWonders.Shared.Notifications;
using Xunit;

namespace LalibelaWonders.UnitTests.Notifications;

public sealed class CatalogAndRenderingTests
{
    private sealed class Catalog(params NotificationEventDefinition[] events) : INotificationCatalog
    {
        public IEnumerable<NotificationEventDefinition> Events => events;
    }

    private static NotificationEventDefinition Event(string body, IReadOnlyDictionary<string, bool>? channels = null, bool mandatory = false, string? locale = "en") =>
        new("test.event", "A test", channels ?? new Dictionary<string, bool> { [NotificationChannels.Email] = true, [NotificationChannels.InApp] = true },
            ["name", "link"], locale is null ? new Dictionary<string, NotificationTexts>() : new Dictionary<string, NotificationTexts> { [locale] = new("Hi {{name}}", "Hello {{name}}", body, "Open") },
            Mandatory: mandatory, LinkField: "link");

    [Fact]
    public void Every_modules_real_events_are_valid() =>
        Assert.NotEmpty(new EventCatalog([new LalibelaWonders.Modules.Identity.Infrastructure.IdentityEvents(), new OwnEvents()]).All);

    [Fact]
    public void A_text_naming_an_undeclared_field_stops_the_catalogue()
    {
        var error = Assert.Throws<InvalidOperationException>(() => new EventCatalog([new Catalog(Event("Your code is {{code}}"))]));
        Assert.Contains("{{code}}", error.Message);
    }

    [Fact]
    public void Missing_english_and_unknown_channels_stop_the_catalogue()
    {
        Assert.Throws<InvalidOperationException>(() => new EventCatalog([new Catalog(Event("x", locale: "de"))]));
        Assert.Throws<InvalidOperationException>(() => new EventCatalog([new Catalog(Event("x", new Dictionary<string, bool> { ["sms"] = true }))]));
    }

    [Fact]
    public void Fields_are_html_encoded_in_the_html_part_only_and_links_must_be_http()
    {
        var renderer = new MessageRenderer(new NotificationOptions());
        var definition = Event("Welcome {{name}}.\n\nSecond paragraph.");
        var fields = new Dictionary<string, string> { ["name"] = "<script>alert(1)</script>", ["link"] = "https://admin.example/en/x?a=1&b=2" };

        var message = renderer.Render(definition, definition.Texts["en"], fields);

        Assert.Contains("&lt;script&gt;", message.Html);
        Assert.DoesNotContain("<script>", message.Html);
        Assert.Contains("Welcome <script>alert(1)</script>.", message.Text);
        Assert.Equal("Welcome <script>alert(1)</script>.", message.Summary);
        Assert.Contains("href=\"https://admin.example/en/x?a=1&amp;b=2\"", message.Html);
        Assert.Equal("https://admin.example/en/x?a=1&b=2", message.Link);

        var unsafeLink = renderer.Render(definition, definition.Texts["en"], new Dictionary<string, string> { ["name"] = "x", ["link"] = "javascript:alert(1)" });
        Assert.Null(unsafeLink.Link);
        Assert.DoesNotContain("javascript:", unsafeLink.Html);
    }

    [Fact]
    public void In_app_is_always_on_mandatory_email_is_locked_and_choices_override_defaults()
    {
        var channels = new Dictionary<string, bool> { [NotificationChannels.Email] = true, [NotificationChannels.InApp] = true, [NotificationChannels.Push] = false };
        var optional = Event("x", channels);
        var mandatory = Event("x", channels, mandatory: true);
        var offEverything = new Dictionary<string, bool> { [NotificationChannels.Email] = false, [NotificationChannels.InApp] = false, [NotificationChannels.Push] = true };

        Assert.True(Channels.Enabled(optional, NotificationChannels.InApp, offEverything));
        Assert.False(Channels.Enabled(optional, NotificationChannels.Email, offEverything));
        Assert.True(Channels.Enabled(optional, NotificationChannels.Push, offEverything));
        Assert.False(Channels.Enabled(optional, NotificationChannels.Push, new Dictionary<string, bool>()));
        Assert.True(Channels.Enabled(mandatory, NotificationChannels.Email, offEverything));
        Assert.False(Channels.Enabled(optional, "sms", offEverything));
    }

    [Theory]
    [InlineData("email", "dave@example.com", "d***@example.com")]
    [InlineData("email", "a@example.com", "a*@example.com")]
    [InlineData("push", "0192-guid", "device")]
    public void Addresses_are_masked_in_the_log(string channel, string address, string expected) => Assert.Equal(expected, Masking.Address(channel, address));

    [Theory]
    [InlineData(421, "Service not available", true)]
    [InlineData(550, "5.4.6 Unusual sending activity detected", true)]
    [InlineData(550, "Mailbox unavailable", false)]
    public void Provider_push_back_is_recognised(int status, string message, bool throttling) => Assert.Equal(throttling, SmtpSender.IsThrottling(status, message));

    [Fact]
    public void Outside_production_every_email_goes_to_the_development_recipient()
    {
        var test = new NotificationOptions { Environment = DeploymentKind.Test, DevelopmentRecipient = "catcher@example.com" };
        Assert.Equal(("catcher@example.com", "[TEST → guest@example.com] Your booking"), DeliveryDispatcher.Redirect(test, "guest@example.com", "Your booking"));

        var production = new NotificationOptions { Environment = DeploymentKind.Production, DevelopmentRecipient = "catcher@example.com" };
        Assert.Equal(("guest@example.com", "Your booking"), DeliveryDispatcher.Redirect(production, "guest@example.com", "Your booking"));
    }

    [Theory]
    [InlineData("https://fcm.googleapis.com/fcm/send/abc", true)]
    [InlineData("https://web.push.apple.com/QGuQ", true)]
    [InlineData("https://updates.push.services.mozilla.com/wpush/v2/x", true)]
    [InlineData("https://wns2-par02p.notify.windows.com/w/?token=x", true)]
    [InlineData("http://fcm.googleapis.com/fcm/send/abc", false)]
    [InlineData("https://fcm.googleapis.com:8443/x", false)]
    [InlineData("https://169.254.169.254/latest/meta-data", false)]
    [InlineData("https://evil.example/push.apple.com", false)]
    public void Only_known_push_services_are_accepted(string endpoint, bool allowed) => Assert.Equal(allowed, PushServices.IsAllowed(endpoint));
}
