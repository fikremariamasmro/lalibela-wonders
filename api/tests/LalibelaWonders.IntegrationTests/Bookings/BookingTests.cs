using System.Net;
using System.Text.Json;
using Xunit;
using static LalibelaWonders.IntegrationTests.IdentityClient;

namespace LalibelaWonders.IntegrationTests.Bookings;

/// <summary>docs/modules/bookings/workflows.md and docs/modules/payments/workflows.md, against the real API and database.</summary>
[Collection(ApiCollection.Name)]
public sealed class BookingTests(ApiFixture api)
{
    private readonly IdentityClient identity = new(api);
    private const string Root = "/api/v1/bookings";
    private const string Pay = "/api/v1/payments";

    private static string V(JsonElement record) => record.GetProperty("version").GetString()!;
    private static string Email() => $"traveller-{Guid.NewGuid():N}@example.com";
    private static DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(3));

    private async Task<(HttpStatusCode Status, JsonElement Body)> Send(HttpMethod method, string path, string token, object? body = null)
    {
        var (response, json) = await identity.SendAsync(method, path, token, body);
        return (response.StatusCode, json);
    }

    private async Task<JsonElement> Ok(HttpMethod method, string path, string token, object? body = null, HttpStatusCode expected = HttpStatusCode.OK)
    {
        var (status, json) = await Send(method, path, token, body);
        Assert.True(status == expected, $"{method} {path}: {(int)status} {json}");
        return Data(json);
    }

    private static object Enquiry(string email, bool consent = true, string? website = null, int adults = 2) => new
    {
        name = "Anna Schmidt", email, phone = "+49 170 1234567", country = "de", locale = "de", startDate = Today.AddDays(90), flexibleDates = true,
        adults, children = 0, message = "We would love to see Timkat.", interests = new[] { "faith", "festivals" }, consent, website,
    };

    private async Task<(HttpStatusCode Status, JsonElement Body)> SubmitAsync(object body)
    {
        var (response, json) = await identity.PostAsync("/api/v1/public/bookings/enquiries", body);
        return (response.StatusCode, json);
    }

    private async Task EnsureInstructionsAsync(string adminToken)
    {
        var current = await Ok(HttpMethod.Get, $"{Pay}/instructions/travel", adminToken);
        await Ok(HttpMethod.Put, $"{Pay}/instructions/travel", adminToken, new
        {
            version = V(current), bankName = "Commercial Bank of Ethiopia", accountName = "Lalibela Wonders Tours", accountNumber = "1000123456789", swift = "CBETETAA",
            texts = new Dictionary<string, string?> { ["en"] = "Please quote your booking reference.", ["de"] = "Bitte geben Sie Ihre Buchungsnummer an." },
        });
    }

    private async Task<JsonElement> FindAsync(string token, string reference)
    {
        var page = await Ok(HttpMethod.Get, $"{Root}/bookings?search={reference}", token);
        var row = Assert.Single(page.GetProperty("items").EnumerateArray());
        return await Ok(HttpMethod.Get, $"{Root}/bookings/{row.GetProperty("id").GetGuid()}", token);
    }

    private object Quote(JsonElement booking, int unitCents = 150_000) => new
    {
        version = V(booking), startDate = Today.AddDays(90), endDate = Today.AddDays(97), adults = 2, children = 0,
        lines = new[] { new { description = "Historic North, 8 days, per person", quantity = 2, unitCents } },
        depositPercent = 30, validUntil = Today.AddDays(14), note = "Timkat in Lalibela is included.",
    };

    [Fact]
    public async Task The_public_form_checks_consent_ignores_bots_and_acknowledges_in_the_travellers_language()
    {
        var (bot, botBody) = await SubmitAsync(Enquiry(Email(), website: "http://spam.example"));
        Assert.Equal(HttpStatusCode.Created, bot);
        Assert.Equal("LW-0000-0000", Data(botBody).GetProperty("reference").GetString());

        var (noConsent, problems) = await SubmitAsync(Enquiry(Email(), consent: false));
        Assert.Equal(HttpStatusCode.BadRequest, noConsent);
        Assert.True(problems.GetProperty("errors").TryGetProperty("consent", out _));

        var email = Email();
        var (status, body) = await SubmitAsync(Enquiry(email));
        Assert.Equal(HttpStatusCode.Created, status);
        var reference = Data(body).GetProperty("reference").GetString()!;
        Assert.Matches(@"^LW-\d{4}-\d{4}$", reference);
        Assert.NotNull(await identity.LatestFieldsAsync("bookings.enquiry_received", email));

        var admin = await identity.AdminAsync();
        var booking = await FindAsync(admin.AccessToken, reference);
        Assert.Equal("enquiry", booking.GetProperty("status").GetString());
        Assert.Equal("DE", booking.GetProperty("country").GetString());
        Assert.Equal("web_contact", booking.GetProperty("source").GetString()); // no tour named: the contact page
    }

    [Fact]
    public async Task Roles_get_only_what_they_may_do()
    {
        var (_, body) = await SubmitAsync(Enquiry(Email()));
        var reference = Data(body).GetProperty("reference").GetString()!;
        var guide = await identity.CreateStaffAsync("Guide");
        var editor = await identity.CreateStaffAsync("Editor");
        var booking = await FindAsync(guide.AccessToken, reference);
        var id = booking.GetProperty("id").GetGuid();
        Assert.Empty(booking.GetProperty("actions").EnumerateArray());
        Assert.Equal(HttpStatusCode.Forbidden, (await Send(HttpMethod.Post, $"{Root}/bookings/{id}/quotes", guide.AccessToken, Quote(booking))).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await Send(HttpMethod.Get, $"{Root}/bookings", editor.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await Send(HttpMethod.Post, $"{Pay}/payments", guide.AccessToken,
            new { ownerType = "booking", ownerId = id, amountCents = 1000, currency = "USD", method = "cash", reference = "X1" })).Status);
    }

    [Fact]
    public async Task Enquiry_to_quote_to_deposit_to_confirmed_with_a_large_balance_confirmed_by_a_second_person()
    {
        var admin = await identity.AdminAsync();
        await EnsureInstructionsAsync(admin.AccessToken);
        var manager = await identity.CreateStaffAsync("BookingsManager");
        var email = Email();
        var (_, body) = await SubmitAsync(Enquiry(email));
        var reference = Data(body).GetProperty("reference").GetString()!;
        var booking = await FindAsync(manager.AccessToken, reference);
        var id = booking.GetProperty("id").GetGuid();
        Assert.Contains("quote", booking.GetProperty("actions").EnumerateArray().Select(a => a.GetString()));

        // Payments need a quote first: there is nothing to pay against.
        var (early, _) = await Send(HttpMethod.Post, $"{Pay}/payments", manager.AccessToken,
            new { ownerType = "booking", ownerId = id, amountCents = 90_000, currency = "USD", method = "bank_transfer", reference = $"TT-{Guid.NewGuid():N}"[..14] });
        Assert.NotEqual(HttpStatusCode.OK, early);

        // A quote of 2 × US$ 1,500 with 30 % deposit: US$ 900 now, US$ 2,100 later.
        booking = await Ok(HttpMethod.Post, $"{Root}/bookings/{id}/quotes", manager.AccessToken, Quote(booking));
        Assert.Equal("quoted", booking.GetProperty("status").GetString());
        Assert.Equal(300_000, booking.GetProperty("totalCents").GetInt32());
        Assert.Equal(90_000, booking.GetProperty("depositCents").GetInt32());
        var quoteFields = await identity.LatestFieldsAsync("bookings.quote_sent", email);
        Assert.NotNull(quoteFields);
        Assert.Contains("1000123456789", quoteFields!["instructions"]);
        Assert.Contains(reference, quoteFields["instructions"]);

        var ledger = await Ok(HttpMethod.Get, $"{Pay}/ledger/booking/{id}", manager.AccessToken);
        Assert.Equal(new[] { "deposit", "balance" }, ledger.GetProperty("requests").EnumerateArray().Select(r => r.GetProperty("kind").GetString()));
        Assert.Equal(300_000, ledger.GetProperty("dueUsdCents").GetInt32());

        // The deposit is counted at once and moves the booking on.
        var depositRef = $"TT-{Guid.NewGuid():N}"[..14];
        await Ok(HttpMethod.Post, $"{Pay}/payments", manager.AccessToken,
            new { ownerType = "booking", ownerId = id, amountCents = 90_000, currency = "USD", method = "bank_transfer", reference = depositRef }, HttpStatusCode.Created);
        var (dup, _) = await Send(HttpMethod.Post, $"{Pay}/payments", manager.AccessToken,
            new { ownerType = "booking", ownerId = id, amountCents = 90_000, currency = "USD", method = "bank_transfer", reference = depositRef });
        Assert.Equal(HttpStatusCode.Conflict, dup);
        await api.PumpOutboxAsync();
        booking = await Ok(HttpMethod.Get, $"{Root}/bookings/{id}", manager.AccessToken);
        Assert.Equal("deposit_paid", booking.GetProperty("status").GetString());
        Assert.Equal(90_000, booking.GetProperty("paidCents").GetInt32());
        Assert.NotNull(await identity.LatestFieldsAsync("bookings.payment_received", email));

        booking = await Ok(HttpMethod.Post, $"{Root}/bookings/{id}/confirm", manager.AccessToken, new { version = V(booking) });
        Assert.Equal("confirmed", booking.GetProperty("status").GetString());
        Assert.NotNull(await identity.LatestFieldsAsync("bookings.booking_confirmed", email));

        // US$ 2,100 is above the limit: it waits for someone who may confirm, and isn't counted until then.
        var balance = await Ok(HttpMethod.Post, $"{Pay}/payments", manager.AccessToken,
            new { ownerType = "booking", ownerId = id, amountCents = 210_000, currency = "USD", method = "bank_transfer", reference = $"TT-{Guid.NewGuid():N}"[..14] }, HttpStatusCode.Created);
        Assert.Equal("awaiting_confirmation", balance.GetProperty("status").GetString());
        var paymentId = balance.GetProperty("id").GetGuid();
        Assert.Equal(HttpStatusCode.Forbidden, (await Send(HttpMethod.Post, $"{Pay}/payments/{paymentId}/confirm", manager.AccessToken)).Status);
        ledger = await Ok(HttpMethod.Get, $"{Pay}/ledger/booking/{id}", manager.AccessToken);
        Assert.Equal(90_000, ledger.GetProperty("paidUsdCents").GetInt32());
        Assert.Equal(210_000, ledger.GetProperty("awaitingUsdCents").GetInt32());

        await Ok(HttpMethod.Post, $"{Pay}/payments/{paymentId}/confirm", admin.AccessToken);
        await api.PumpOutboxAsync();
        booking = await Ok(HttpMethod.Get, $"{Root}/bookings/{id}", manager.AccessToken);
        Assert.Equal(300_000, booking.GetProperty("paidCents").GetInt32());

        // Refunds are limited to what was paid.
        var (tooMuch, _) = await Send(HttpMethod.Post, $"{Pay}/refunds", manager.AccessToken,
            new { ownerType = "booking", ownerId = id, amountCents = 300_001, currency = "USD", method = "bank_transfer", reason = "Too much" });
        Assert.Equal(HttpStatusCode.BadRequest, tooMuch);

        var history = booking.GetProperty("history").EnumerateArray().Select(h => h.GetProperty("to").GetString()).Reverse().ToList();
        Assert.Equal(new[] { "enquiry", "quoted", "deposit_paid", "confirmed" }, history);
    }

    [Fact]
    public async Task A_quote_needs_payment_instructions_and_valid_lines_and_an_enquiry_can_be_declined()
    {
        var manager = await identity.CreateStaffAsync("BookingsManager");
        var (_, body) = await SubmitAsync(Enquiry(Email()));
        var booking = await FindAsync(manager.AccessToken, Data(body).GetProperty("reference").GetString()!);
        var id = booking.GetProperty("id").GetGuid();

        var (bad, problems) = await Send(HttpMethod.Post, $"{Root}/bookings/{id}/quotes", manager.AccessToken, new
        {
            version = V(booking), startDate = Today.AddDays(-1), endDate = Today.AddDays(-3), adults = 0, children = 0,
            lines = new[] { new { description = "", quantity = 0, unitCents = -1 } }, depositPercent = 5, validUntil = Today.AddDays(200),
        });
        Assert.Equal(HttpStatusCode.BadRequest, bad);
        var errors = problems.GetProperty("errors");
        foreach (var field in new[] { "startDate", "adults", "depositPercent", "validUntil", "lines.0.description", "lines.0.quantity", "lines.0.unitCents" })
            Assert.True(errors.TryGetProperty(field, out _), field);

        var (stale, _) = await Send(HttpMethod.Post, $"{Root}/bookings/{id}/decline", manager.AccessToken, new { version = "1", reason = "Fully booked" });
        Assert.Equal(HttpStatusCode.Conflict, stale);
        booking = await Ok(HttpMethod.Post, $"{Root}/bookings/{id}/decline", manager.AccessToken, new { version = V(booking), reason = "Fully booked at Timkat" });
        Assert.Equal("declined", booking.GetProperty("status").GetString());
        Assert.Empty(booking.GetProperty("actions").EnumerateArray());
        var open = await Ok(HttpMethod.Get, $"{Root}/bookings?status=open&search={booking.GetProperty("reference").GetString()}", manager.AccessToken);
        Assert.Equal(0, open.GetProperty("total").GetInt32());
    }

    [Fact]
    public async Task Staff_add_enquiries_from_whatsapp_and_record_travellers()
    {
        var manager = await identity.CreateStaffAsync("BookingsManager");
        var created = await Ok(HttpMethod.Post, $"{Root}/bookings", manager.AccessToken, new
        {
            name = "Jean Dupont", email = Email(), country = "FR", locale = "fr", flexibleDates = true, adults = 1, children = 1, message = "Asked on WhatsApp.",
        }, HttpStatusCode.Created);
        var booking = await FindAsync(manager.AccessToken, created.GetProperty("reference").GetString()!);
        Assert.Equal("staff", booking.GetProperty("source").GetString());
        booking = await Ok(HttpMethod.Put, $"{Root}/bookings/{booking.GetProperty("id").GetGuid()}/travellers", manager.AccessToken, new
        {
            version = V(booking), travellers = new[] { new { name = "Jean Dupont", nationality = "FR" }, new { name = "Léa Dupont", nationality = "FR" } },
        });
        Assert.Equal(2, booking.GetProperty("travellers").GetArrayLength());
        var summary = await Ok(HttpMethod.Get, $"{Root}/bookings/summary", manager.AccessToken);
        Assert.True(summary.GetProperty("openEnquiries").GetInt32() >= 1);
    }

    [Fact]
    public async Task The_trip_builder_keeps_places_days_budget_and_comfort()
    {
        var destination = Guid.NewGuid();
        var (bad, problems) = await SubmitAsync(new
        {
            name = "Léa Martin", email = Email(), locale = "fr", flexibleDates = true, adults = 2, children = 1, consent = true, source = "builder",
            days = 90, budget = "cheap", comfort = "palace",
        });
        Assert.Equal(HttpStatusCode.BadRequest, bad);
        foreach (var field in new[] { "days", "budget", "comfort" }) Assert.True(problems.GetProperty("errors").TryGetProperty(field, out _), field);

        var (status, body) = await SubmitAsync(new
        {
            name = "Léa Martin", email = Email(), locale = "fr", startDate = Today.AddDays(120), flexibleDates = false, adults = 2, children = 1, consent = true,
            source = "builder", destinations = new[] { destination }, days = 10, budget = "1500_3000", comfort = "comfort", interests = new[] { "history", "trekking" },
        });
        Assert.Equal(HttpStatusCode.Created, status);
        var admin = await identity.AdminAsync();
        var booking = await FindAsync(admin.AccessToken, Data(body).GetProperty("reference").GetString()!);
        Assert.Equal("web_builder", booking.GetProperty("source").GetString());
        Assert.Equal(10, booking.GetProperty("days").GetInt32());
        Assert.Equal("1500_3000", booking.GetProperty("budget").GetString());
        Assert.Equal("comfort", booking.GetProperty("comfort").GetString());
        Assert.Equal(destination, Assert.Single(booking.GetProperty("destinations").EnumerateArray()).GetGuid());
        Assert.Equal(Today.AddDays(129).ToString("yyyy-MM-dd"), booking.GetProperty("endDate").GetString());
    }

    [Fact]
    public async Task The_calendar_lists_trips_overlapping_its_range()
    {
        var manager = await identity.CreateStaffAsync("BookingsManager");
        var start = Today.AddDays(200);
        var created = await Ok(HttpMethod.Post, $"{Root}/bookings", manager.AccessToken, new
        {
            name = "Calendar Test", email = Email(), locale = "en", startDate = start, flexibleDates = false, adults = 2, children = 0,
        }, HttpStatusCode.Created);
        var reference = created.GetProperty("reference").GetString()!;
        string Range(DateOnly f, DateOnly t) => $"{Root}/bookings?status=open&search={reference}&from={f:yyyy-MM-dd}&to={t:yyyy-MM-dd}";
        Assert.Equal(1, (await Ok(HttpMethod.Get, Range(start.AddDays(-3), start.AddDays(3)), manager.AccessToken)).GetProperty("total").GetInt32());
        Assert.Equal(0, (await Ok(HttpMethod.Get, Range(start.AddDays(1), start.AddDays(20)), manager.AccessToken)).GetProperty("total").GetInt32());
        var (tooLong, _) = await Send(HttpMethod.Get, Range(start, start.AddDays(90)), manager.AccessToken);
        Assert.Equal(HttpStatusCode.BadRequest, tooLong);
    }
}
