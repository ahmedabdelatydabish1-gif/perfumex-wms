using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;
namespace PerfumexWms.Infrastructure.Identity;
internal sealed class MfaCryptography(IOptions<MfaOptions> options)
{
    private byte[] Key
    {
        get
        {
            var value=options.Value.EncryptionKey;
            if(string.IsNullOrWhiteSpace(value)||Encoding.UTF8.GetByteCount(value)<32)throw new InvalidOperationException("Configure Authentication:Mfa:EncryptionKey externally with at least 32 UTF-8 bytes.");
            return SHA256.HashData(Encoding.UTF8.GetBytes(value));
        }
    }
    public string Encrypt(byte[] plaintext)
    {
        var nonce=RandomNumberGenerator.GetBytes(12);var cipher=new byte[plaintext.Length];var tag=new byte[16];
        using var aes=new AesGcm(Key,16);aes.Encrypt(nonce,plaintext,cipher,tag);
        return Convert.ToBase64String(nonce.Concat(tag).Concat(cipher).ToArray());
    }
    public byte[] Decrypt(string encoded)
    {
        var all=Convert.FromBase64String(encoded);if(all.Length<29)throw new CryptographicException("Encrypted MFA secret is invalid.");
        var plain=new byte[all.Length-28];using var aes=new AesGcm(Key,16);aes.Decrypt(all[..12],all[28..],all[12..28],plain);return plain;
    }
}
