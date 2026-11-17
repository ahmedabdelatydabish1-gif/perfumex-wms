using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text;
namespace PerfumexWms.Infrastructure.Identity;
internal static class Totp
{
    private const string Alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    public static string Base32Encode(ReadOnlySpan<byte> data)
    {
        var output=new StringBuilder();int buffer=0,bits=0;
        foreach(var b in data){buffer=(buffer<<8)|b;bits+=8;while(bits>=5){output.Append(Alphabet[(buffer>>(bits-5))&31]);bits-=5;}}
        if(bits>0)output.Append(Alphabet[(buffer<<(5-bits))&31]);return output.ToString();
    }
    public static bool Verify(ReadOnlySpan<byte> secret,string code,long step)
    {
        if(code.Length!=6||code.Any(c=>c<'0'||c>'9'))return false;
        Span<byte> counter=stackalloc byte[8];BinaryPrimitives.WriteInt64BigEndian(counter,step);
        var hash=HMACSHA1.HashData(secret,counter);var offset=hash[^1]&0x0f;
        var value=((hash[offset]&0x7f)<<24)|(hash[offset+1]<<16)|(hash[offset+2]<<8)|hash[offset+3];
        return string.Equals((value%1_000_000).ToString("D6",System.Globalization.CultureInfo.InvariantCulture),code,StringComparison.Ordinal);
    }
}
