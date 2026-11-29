using System.Security.Claims;
using System.Text;
using LalibelaWonders.Modules.Identity.Contracts;
using LalibelaWonders.Modules.Identity.Persistence;
using LalibelaWonders.Modules.Identity.Persistence.Entities;
using LalibelaWonders.Shared.Auth;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace LalibelaWonders.Modules.Identity.Infrastructure;

/// <summary>Issues the access token (a 15-minute JWT) and the next refresh token of a device
/// session. The refresh token row is added to the context; the caller saves.</summary>
internal sealed class TokenIssuer(IdentityOptions options, PermissionResolver permissions, TimeProvider clock)
{
    private readonly JsonWebTokenHandler handler = new();

    public static SymmetricSecurityKey SigningKey(string key) => new(Encoding.UTF8.GetBytes(key));

    public TokenResponse Issue(IdentityDbContext db, User user, ClientInfo client, RefreshToken? previous = null)
    {
        var now = clock.GetUtcNow();
        var familyId = previous?.FamilyId ?? Guid.CreateVersion7();
        var familyExpires = previous?.FamilyExpiresAtUtc ?? now + options.SessionMaxLifetime;

        var claims = new List<Claim>
        {
            new(Caller.ClaimTypes.Subject, user.Id.ToString()),
            new(Caller.ClaimTypes.Email, user.Email),
            new(Caller.ClaimTypes.Name, user.FullName),
            new(Caller.ClaimTypes.SecurityVersion, user.SecurityVersion.ToString(System.Globalization.CultureInfo.InvariantCulture)),
            new(Caller.ClaimTypes.Session, familyId.ToString()),
        };
        claims.AddRange(permissions.For(user.RoleCodes).Select(code => new Claim(Caller.ClaimTypes.Permission, code)));

        var accessExpires = now + options.AccessTokenLifetime;
        var access = handler.CreateToken(new SecurityTokenDescriptor
        {
            Issuer = AccessTokens.Issuer,
            Audience = AccessTokens.Audience,
            Subject = new ClaimsIdentity(claims),
            IssuedAt = now.UtcDateTime,
            NotBefore = now.UtcDateTime,
            Expires = accessExpires.UtcDateTime,
            SigningCredentials = new SigningCredentials(SigningKey(options.SigningKey), SecurityAlgorithms.HmacSha256),
        });

        var refresh = SecretTokens.New();
        var refreshExpires = Min(now + options.RefreshIdleLifetime, familyExpires);
        db.RefreshTokens.Add(new RefreshToken
        {
            Id = Guid.CreateVersion7(),
            UserId = user.Id,
            FamilyId = familyId,
            TokenHash = SecretTokens.Hash(refresh),
            CreatedAtUtc = now,
            ExpiresAtUtc = refreshExpires,
            FamilyExpiresAtUtc = familyExpires,
            UserAgent = client.UserAgent,
            IpAddress = client.IpAddress,
        });
        return new TokenResponse(access, accessExpires, refresh, refreshExpires);
    }

    private static DateTimeOffset Min(DateTimeOffset a, DateTimeOffset b) => a < b ? a : b;
}
