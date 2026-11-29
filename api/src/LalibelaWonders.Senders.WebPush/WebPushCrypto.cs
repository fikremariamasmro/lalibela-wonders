using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace LalibelaWonders.Senders.WebPush;

/// <summary>Web Push message encryption (RFC 8291, "aes128gcm" content coding of RFC 8188) and the
/// VAPID signature (RFC 8292), with the platform's own cryptography: P-256 ECDH, HKDF-SHA256,
/// AES-128-GCM and ES256.</summary>
internal static class WebPushCrypto
{
    private const int RecordSize = 4096;

    public static byte[] Encrypt(byte[] plaintext, byte[] userAgentPublicKey, byte[] authSecret, byte[]? salt = null, ECDiffieHellman? serverKey = null)
    {
        if (userAgentPublicKey.Length != 65 || userAgentPublicKey[0] != 0x04) throw new ArgumentException("The subscription's p256dh key isn't an uncompressed P-256 point.");
        if (authSecret.Length != 16) throw new ArgumentException("The subscription's auth secret isn't 16 bytes.");
        salt ??= RandomNumberGenerator.GetBytes(16);

        using var server = serverKey ?? ECDiffieHellman.Create(ECCurve.NamedCurves.nistP256);
        var serverPublic = PublicPoint(server.ExportParameters(false));
        using var userAgent = ECDiffieHellman.Create(new ECParameters
        {
            Curve = ECCurve.NamedCurves.nistP256,
            Q = new ECPoint { X = userAgentPublicKey[1..33], Y = userAgentPublicKey[33..65] },
        });
        var shared = server.DeriveRawSecretAgreement(userAgent.PublicKey);

        var (key, nonce) = ContentKeys(shared, authSecret, userAgentPublicKey, serverPublic, salt);

        // One record: the message, the last-record delimiter 0x02, no further padding.
        var record = new byte[plaintext.Length + 1];
        plaintext.CopyTo(record, 0);
        record[^1] = 0x02;
        var ciphertext = new byte[record.Length];
        var tag = new byte[16];
        using (var aes = new AesGcm(key, 16)) aes.Encrypt(nonce, record, ciphertext, tag);

        var output = new byte[16 + 4 + 1 + serverPublic.Length + ciphertext.Length + tag.Length];
        var span = output.AsSpan();
        salt.CopyTo(span);
        BinaryPrimitives.WriteUInt32BigEndian(span[16..], RecordSize);
        span[20] = (byte)serverPublic.Length;
        serverPublic.CopyTo(span[21..]);
        ciphertext.CopyTo(span[(21 + serverPublic.Length)..]);
        tag.CopyTo(span[(21 + serverPublic.Length + ciphertext.Length)..]);
        return output;
    }

    /// <summary>The content key and nonce both sides derive (RFC 8291 §3.4, RFC 8188 §2.2).</summary>
    public static (byte[] Key, byte[] Nonce) ContentKeys(byte[] sharedSecret, byte[] authSecret, byte[] userAgentPublic, byte[] serverPublic, byte[] salt)
    {
        var info = Concat(Encoding.ASCII.GetBytes("WebPush: info\0"), userAgentPublic, serverPublic);
        var ikm = HKDF.DeriveKey(HashAlgorithmName.SHA256, sharedSecret, 32, authSecret, info);
        var prk = HKDF.Extract(HashAlgorithmName.SHA256, ikm, salt);
        var key = HKDF.Expand(HashAlgorithmName.SHA256, prk, 16, Encoding.ASCII.GetBytes("Content-Encoding: aes128gcm\0"));
        var nonce = HKDF.Expand(HashAlgorithmName.SHA256, prk, 12, Encoding.ASCII.GetBytes("Content-Encoding: nonce\0"));
        return (key, nonce);
    }

    /// <summary>A VAPID JWT for the push service's origin, valid 12 hours, signed ES256.</summary>
    public static string VapidToken(string audience, string subject, ECDsa privateKey, DateTimeOffset now)
    {
        var header = Base64Url(JsonSerializer.SerializeToUtf8Bytes(new { typ = "JWT", alg = "ES256" }));
        var claims = Base64Url(JsonSerializer.SerializeToUtf8Bytes(new { aud = audience, exp = now.AddHours(12).ToUnixTimeSeconds(), sub = subject }));
        var signature = privateKey.SignData(Encoding.ASCII.GetBytes($"{header}.{claims}"), HashAlgorithmName.SHA256, DSASignatureFormat.IeeeP1363FixedFieldConcatenation);
        return $"{header}.{claims}.{Base64Url(signature)}";
    }

    public static ECDsa VapidKey(string publicKey, string privateKey)
    {
        var q = FromBase64Url(publicKey);
        if (q.Length != 65 || q[0] != 0x04) throw new InvalidOperationException("WebPush:PublicKey isn't an uncompressed P-256 public key.");
        return ECDsa.Create(new ECParameters
        {
            Curve = ECCurve.NamedCurves.nistP256,
            Q = new ECPoint { X = q[1..33], Y = q[33..65] },
            D = FromBase64Url(privateKey),
        });
    }

    public static byte[] PublicPoint(ECParameters parameters) => Concat([0x04], parameters.Q.X!, parameters.Q.Y!);

    public static string Base64Url(ReadOnlySpan<byte> data) => Convert.ToBase64String(data).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    public static byte[] FromBase64Url(string value)
    {
        var s = value.Trim().Replace('-', '+').Replace('_', '/');
        return Convert.FromBase64String(s.PadRight(s.Length + (4 - s.Length % 4) % 4, '='));
    }

    private static byte[] Concat(params byte[][] parts)
    {
        var output = new byte[parts.Sum(p => p.Length)];
        var offset = 0;
        foreach (var part in parts) { part.CopyTo(output, offset); offset += part.Length; }
        return output;
    }
}
