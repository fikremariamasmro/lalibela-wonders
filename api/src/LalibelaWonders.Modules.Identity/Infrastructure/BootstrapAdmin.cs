using LalibelaWonders.Modules.Identity.Persistence;
using LalibelaWonders.Modules.Identity.Persistence.Entities;
using LalibelaWonders.Shared.Auth;
using LalibelaWonders.Shared.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace LalibelaWonders.Modules.Identity.Infrastructure;

/// <summary>Creates the first admin from Bootstrap:Admin:* when there are no users yet. It never
/// changes an existing user, and the admin still enrolls 2FA at the first sign-in.</summary>
internal sealed class BootstrapAdmin(IdentityDbContext db, Passwords passwords, IdentityOptions options, TimeProvider clock, ILogger<BootstrapAdmin> logger) : IStartupTask
{
    public async Task RunAsync(CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(options.BootstrapEmail) || string.IsNullOrEmpty(options.BootstrapPassword)) return;
        if (await db.Users.AnyAsync(ct)) return;

        var now = clock.GetUtcNow();
        var email = options.BootstrapEmail.Trim();
        var user = new User
        {
            Id = Guid.CreateVersion7(),
            Email = email,
            NormalizedEmail = Emails.Normalize(email),
            FullName = options.BootstrapFullName,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            Roles = [new UserRole { RoleCode = Roles.Admin }],
        };
        user.PasswordHash = passwords.Hash(user, options.BootstrapPassword);
        db.Users.Add(user);
        db.Audit(null, IdentityAuditActions.UserBootstrapped, "user", user.Id.ToString());
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Created the first admin account for {Email}; it enrolls two-factor at the first sign-in", email);
    }
}

internal static class Emails
{
    public static string Normalize(string email) => email.Trim().ToUpperInvariant();

    public static bool IsValid(string? email) =>
        !string.IsNullOrWhiteSpace(email) && email.Length <= 254 && System.Net.Mail.MailAddress.TryCreate(email.Trim(), out var parsed) && parsed.Address == email.Trim();
}
