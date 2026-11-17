using System.Security.Cryptography;
using Microsoft.Extensions.Options;
namespace PerfumexWms.Infrastructure.Identity;
public sealed class PasswordSecurityService(IOptions<PasswordSecurityOptions> options)
{
    private const string Algorithm = "pbkdf2-sha256";
    private readonly PasswordSecurityOptions _options = options.Value;
    public IReadOnlyList<string> Validate(string password)
    {
        ArgumentNullException.ThrowIfNull(password);
        var errors = new List<string>();
        if (password.Length < _options.MinimumLength) errors.Add($"Password must be at least {_options.MinimumLength} characters.");
        if (_options.RequireUppercase && !password.Any(char.IsUpper)) errors.Add("Password must contain an uppercase letter.");
        if (_options.RequireLowercase && !password.Any(char.IsLower)) errors.Add("Password must contain a lowercase letter.");
        if (_options.RequireDigit && !password.Any(char.IsDigit)) errors.Add("Password must contain a digit.");
        if (_options.RequireNonAlphanumeric && !password.Any(c => !char.IsLetterOrDigit(c))) errors.Add("Password must contain a non-alphanumeric character.");
        return errors;
    }
    public string Hash(string password)
    {
        ArgumentNullException.ThrowIfNull(password);
        var errors=Validate(password);
        if(errors.Count>0) throw new ArgumentException(string.Join(" ",errors),nameof(password));
        ValidateConfiguration();
        var salt=RandomNumberGenerator.GetBytes(_options.SaltSizeBytes);
        var hash=Rfc2898DeriveBytes.Pbkdf2(password,salt,_options.Iterations,HashAlgorithmName.SHA256,_options.HashSizeBytes);
        return $"{Algorithm}$1${_options.Iterations}${Convert.ToBase64String(salt)}${Convert.ToBase64String(hash)}";
    }
    public bool Verify(string? encodedHash, string password)
    {
        if(string.IsNullOrEmpty(encodedHash) || password is null) return false;
        var parts=encodedHash.Split('$');
        if(parts.Length!=5 || parts[0]!=Algorithm || parts[1]!="1" || !int.TryParse(parts[2],out var iterations) || iterations is < 100_000 or > 2_000_000) return false;
        try
        {
            var salt=Convert.FromBase64String(parts[3]); var expected=Convert.FromBase64String(parts[4]);
            if(salt.Length is < 16 or > 64 || expected.Length is < 16 or > 64) return false;
            var actual=Rfc2898DeriveBytes.Pbkdf2(password,salt,iterations,HashAlgorithmName.SHA256,expected.Length);
            return CryptographicOperations.FixedTimeEquals(actual,expected);
        }
        catch(FormatException) { return false; }
        catch(ArgumentException) { return false; }
    }
    private void ValidateConfiguration()
    {
        if(_options.Iterations is <100_000 or >2_000_000) throw new InvalidOperationException("Password PBKDF2 iterations must be between 100,000 and 2,000,000.");
        if(_options.SaltSizeBytes is <16 or >64 || _options.HashSizeBytes is <16 or >64) throw new InvalidOperationException("Password salt and hash sizes must be between 16 and 64 bytes.");
        if(_options.MinimumLength<8 || _options.MinimumLength>256) throw new InvalidOperationException("Password minimum length must be between 8 and 256.");
    }
}
