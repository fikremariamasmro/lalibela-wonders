namespace LalibelaWonders.Shared.Auth;

/// <summary>What Identity puts in its access tokens and the API host checks: one definition for both.</summary>
public static class AccessTokens
{
    public const string Issuer = "lalibela-wonders";
    public const string Audience = "lalibela-wonders-admin";
}
