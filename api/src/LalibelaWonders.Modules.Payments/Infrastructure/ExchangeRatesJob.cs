using System.Net.Http.Json;
using System.Text.Json.Serialization;
using LalibelaWonders.Modules.Payments.Persistence;
using LalibelaWonders.Modules.Payments.Persistence.Entities;
using LalibelaWonders.Shared.Hosting;
using LalibelaWonders.Shared.Revalidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace LalibelaWonders.Modules.Payments.Infrastructure;

/// <summary>Keeps the display rates (EUR, GBP, ETB per US dollar) at most a day old, from a public rates feed
/// (<c>Payments:RatesUrl</c>). Only the base currency is sent; a failed fetch keeps yesterday's rates
/// (docs/modules/payments/domain-model.md#display-rates).</summary>
internal sealed class ExchangeRatesJob(PaymentsDbContext db, IHttpClientFactory http, IPageRevalidator revalidator, IConfiguration configuration,
    TimeProvider clock, ILogger<ExchangeRatesJob> log) : IRecurringJob
{
    public const string Client = "payments.rates";
    public static readonly IReadOnlyList<string> Shown = ["EUR", "GBP", "ETB"];

    public string Name => "payments.exchange_rates";
    public TimeSpan Interval => TimeSpan.FromHours(1);
    public int BatchSize => 1;

    public async Task<int> RunAsync(CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var oldest = await db.Rates.AsNoTracking().Where(r => Shown.Contains(r.Currency)).Select(r => (DateTimeOffset?)r.UpdatedAtUtc).MinAsync(ct);
        var count = await db.Rates.CountAsync(r => Shown.Contains(r.Currency), ct);
        if (count == Shown.Count && oldest > now.AddHours(-20)) return 0;

        var url = configuration["Payments:RatesUrl"] ?? "https://open.er-api.com/v6/latest/USD";
        Feed? feed;
        try
        {
            feed = await http.CreateClient(Client).GetFromJsonAsync<Feed>(url, ct);
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or System.Text.Json.JsonException)
        {
            log.LogWarning(e, "Exchange rates couldn't be fetched; keeping the last ones.");
            return 0;
        }
        if (feed?.Rates is null) return 0;

        var changed = 0;
        foreach (var currency in Shown)
        {
            if (!feed.Rates.TryGetValue(currency, out var perUsd) || perUsd <= 0 || perUsd > 100_000) continue;
            var row = await db.Rates.FirstOrDefaultAsync(r => r.Currency == currency, ct);
            if (row is null) db.Rates.Add(row = new ExchangeRate { Currency = currency });
            row.PerUsd = decimal.Round(perUsd, 8); row.Source = new Uri(url).Host; row.UpdatedAtUtc = now;
            changed++;
        }
        if (changed == 0) return 0;
        await db.SaveChangesAsync(ct);
        await revalidator.RevalidateAsync(["rates"], ct);
        log.LogInformation("Exchange rates updated for {Count} currencies.", changed);
        return 0;
    }

    private sealed record Feed([property: JsonPropertyName("rates")] Dictionary<string, decimal>? Rates);
}
