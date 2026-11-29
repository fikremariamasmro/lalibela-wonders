using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text;
using LalibelaWonders.Senders.WebPush;
using Xunit;

namespace LalibelaWonders.UnitTests.Notifications;

/// <summary>The push payload must decrypt the way a browser decrypts it (RFC 8291), and the VAPID
/// token must verify with the public key the browser subscribed with (RFC 8292).</summary>
public sealed class WebPushCryptoTests
{
    [Fact]
    public void A_payload_decrypts_with_the_subscriptions_private_key_and_auth_secret()
    {
        using var browser = ECDiffieHellman.Create(ECCurve.NamedCurves.nistP256);
        var browserPublic = WebPushCrypto.PublicPoint(browser.ExportParameters(false));
        var auth = RandomNumberGenerator.GetBytes(16);
        var plaintext = Encoding.UTF8.GetBytes("""{"title":"New enquiry","body":"Abebe wants a 4-day tour","url":"https://admin.example/en"}""");

        var message = WebPushCrypto.Encrypt(plaintext, browserPublic, auth);

        // The browser's side: read the aes128gcm header, derive the same key, decrypt.
        var salt = message[..16];
        Assert.Equal(4096u, BinaryPrimitives.ReadUInt32BigEndian(message.AsSpan(16, 4)));
        var keyLength = message[20];
        Assert.Equal(65, keyLength);
        var serverPublic = message[21..(21 + keyLength)];
        var body = message[(21 + keyLength)..];
        using var server = ECDiffieHellman.Create(new ECParameters
        {
            Curve = ECCurve.NamedCurves.nistP256,
            Q = new ECPoint { X = serverPublic[1..33], Y = serverPublic[33..65] },
        });
        var shared = browser.DeriveRawSecretAgreement(server.PublicKey);
        var (key, nonce) = WebPushCrypto.ContentKeys(shared, auth, browserPublic, serverPublic, salt);
        var record = new byte[body.Length - 16];
        using (var aes = new AesGcm(key, 16)) aes.Decrypt(nonce, body[..^16], body[^16..], record);

        Assert.Equal(0x02, record[^1]);
        Assert.Equal(plaintext, record[..^1]);
    }

    [Fact]
    public void A_tampered_payload_fails_to_decrypt()
    {
        using var browser = ECDiffieHellman.Create(ECCurve.NamedCurves.nistP256);
        var browserPublic = WebPushCrypto.PublicPoint(browser.ExportParameters(false));
        var auth = RandomNumberGenerator.GetBytes(16);
        var message = WebPushCrypto.Encrypt("hello"u8.ToArray(), browserPublic, auth);
        message[^20] ^= 0xFF;

        var serverPublic = message[21..86];
        using var server = ECDiffieHellman.Create(new ECParameters { Curve = ECCurve.NamedCurves.nistP256, Q = new ECPoint { X = serverPublic[1..33], Y = serverPublic[33..65] } });
        var (key, nonce) = WebPushCrypto.ContentKeys(browser.DeriveRawSecretAgreement(server.PublicKey), auth, browserPublic, serverPublic, message[..16]);
        var body = message[86..];
        using var aes = new AesGcm(key, 16);
        Assert.ThrowsAny<CryptographicException>(() => aes.Decrypt(nonce, body[..^16], body[^16..], new byte[body.Length - 16]));
    }

    [Fact]
    public void The_vapid_token_verifies_with_the_public_key_and_names_the_push_service()
    {
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var parameters = key.ExportParameters(true);
        var publicKey = WebPushCrypto.Base64Url(WebPushCrypto.PublicPoint(parameters));
        using var vapid = WebPushCrypto.VapidKey(publicKey, WebPushCrypto.Base64Url(parameters.D));
        var now = DateTimeOffset.FromUnixTimeSeconds(1_800_000_000);

        var token = WebPushCrypto.VapidToken("https://fcm.googleapis.com", "mailto:ops@example.com", vapid, now);

        var parts = token.Split('.');
        Assert.True(key.VerifyData(Encoding.ASCII.GetBytes($"{parts[0]}.{parts[1]}"), WebPushCrypto.FromBase64Url(parts[2]),
            HashAlgorithmName.SHA256, DSASignatureFormat.IeeeP1363FixedFieldConcatenation));
        var claims = Encoding.UTF8.GetString(WebPushCrypto.FromBase64Url(parts[1]));
        Assert.Contains("\"aud\":\"https://fcm.googleapis.com\"", claims);
        Assert.Contains($"\"exp\":{now.AddHours(12).ToUnixTimeSeconds()}", claims);
    }
}
