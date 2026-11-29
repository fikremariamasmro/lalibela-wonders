using System.Text;
using LalibelaWonders.Shared.Auth;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;

namespace LalibelaWonders.ApiHost.Infrastructure;

/// <summary>Validates the access tokens Identity issues (HS256, its issuer and audience, 30 seconds
/// of clock skew). Claims keep their JWT names, which <see cref="Caller"/> reads.</summary>
public static class Authentication
{
    public static IServiceCollection AddApiAuthentication(this IServiceCollection services, IConfiguration configuration)
    {
        var key = configuration["Jwt:SigningKey"];
        if (string.IsNullOrEmpty(key)) throw new InvalidOperationException("Jwt:SigningKey is missing.");
        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
        {
            o.MapInboundClaims = false;
            o.TokenValidationParameters = new TokenValidationParameters
            {
                ValidIssuer = AccessTokens.Issuer,
                ValidAudience = AccessTokens.Audience,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)),
                ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
                ValidateIssuerSigningKey = true,
                RequireExpirationTime = true,
                ClockSkew = TimeSpan.FromSeconds(30),
                NameClaimType = Caller.ClaimTypes.Name,
            };
        });
        services.AddAuthorization();
        return services;
    }
}
