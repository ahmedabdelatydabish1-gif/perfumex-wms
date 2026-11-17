using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Infrastructure.Persistence;
namespace PerfumexWms.Infrastructure.Identity;
public sealed class MfaService(AppDbContext db,MfaCryptography cryptography,IOptions<MfaOptions> options)
{
    public Task<bool> IsEnabledAsync(Guid userId,CancellationToken ct=default)=>db.UserMfas.AnyAsync(x=>x.UserId==userId&&x.IsEnabled,ct);
    private void ValidateTotpOptions()
    {
        if(options.Value.TotpStepSeconds is <15 or >120)throw new InvalidOperationException("TOTP step must be between 15 and 120 seconds.");
        if(options.Value.AllowedClockSkewSteps is <0 or >2)throw new InvalidOperationException("TOTP clock skew must be between 0 and 2 steps.");
    }
    public async Task<MfaEnrollment> BeginEnrollmentAsync(Guid userId,CancellationToken ct=default)
    {
        ValidateTotpOptions();
        if(await db.UserMfas.AnyAsync(x=>x.UserId==userId&&x.IsEnabled,ct))throw new InvalidOperationException("MFA is already enabled.");
        var record=await db.UserMfas.SingleOrDefaultAsync(x=>x.UserId==userId,ct);
        if(record is null){record=new UserMfa(userId);db.UserMfas.Add(record);}
        var secret=RandomNumberGenerator.GetBytes(20);record.SetPendingSecret(cryptography.Encrypt(secret));await db.SaveChangesAsync(ct);
        var encoded=Totp.Base32Encode(secret);var user=await db.Users.Where(x=>x.Id==userId).Select(x=>x.Email).SingleAsync(ct);
        var issuer=Uri.EscapeDataString(options.Value.Issuer);var label=Uri.EscapeDataString($"{options.Value.Issuer}:{user}");
        return new MfaEnrollment(encoded,$"otpauth://totp/{label}?secret={encoded}&issuer={issuer}&algorithm=SHA1&digits=6&period={options.Value.TotpStepSeconds}",Array.Empty<string>());
    }
    public async Task<IReadOnlyList<string>?> ConfirmEnrollmentAsync(Guid userId,string code,CancellationToken ct=default)
    {
        ValidateTotpOptions();
        var record=await db.UserMfas.SingleOrDefaultAsync(x=>x.UserId==userId,ct);
        if(record?.EncryptedTotpSecret is null||record.IsEnabled)return null;
        var secret=cryptography.Decrypt(record.EncryptedTotpSecret);var step=DateTimeOffset.UtcNow.ToUnixTimeSeconds()/options.Value.TotpStepSeconds;
        var accepted=FindStep(secret,code,step);if(accepted is null)return null;
        var recovery=Enumerable.Range(0,10).Select(_=>Convert.ToHexString(RandomNumberGenerator.GetBytes(8))).ToArray();
        record.Enable(DateTime.UtcNow,recovery.Select(HashRecoveryCode));record.RecordTotpStep(accepted.Value);await db.SaveChangesAsync(ct);return recovery;
    }
    public async Task<bool> VerifyLoginAsync(Guid userId,string code,CancellationToken ct=default)
    {
        ValidateTotpOptions();
        var record=await db.UserMfas.SingleOrDefaultAsync(x=>x.UserId==userId&&x.IsEnabled,ct);if(record is null)return false;
        var nowStep=DateTimeOffset.UtcNow.ToUnixTimeSeconds()/options.Value.TotpStepSeconds;var secret=cryptography.Decrypt(record.EncryptedTotpSecret!);
        var accepted=FindStep(secret,code,nowStep);
        if(accepted is not null)
        {
            if(record.LastAcceptedTotpStep is { } last&&accepted.Value<=last)return false;
            record.RecordTotpStep(accepted.Value);await db.SaveChangesAsync(ct);return true;
        }
        if(!record.ConsumeRecoveryCodeHash(HashRecoveryCode(code)))return false;
        await db.SaveChangesAsync(ct);return true;
    }
    public async Task<bool> DisableAsync(Guid userId,string code,CancellationToken ct=default)
    {
        var record=await db.UserMfas.SingleOrDefaultAsync(x=>x.UserId==userId&&x.IsEnabled,ct);if(record is null)return false;
        var secret=cryptography.Decrypt(record.EncryptedTotpSecret!);var current=DateTimeOffset.UtcNow.ToUnixTimeSeconds()/options.Value.TotpStepSeconds;
        var accepted=FindStep(secret,code,current);
        if(accepted is not null)
        {
            if(record.LastAcceptedTotpStep is { } last&&accepted.Value<=last)return false;
            record.RecordTotpStep(accepted.Value);
        }
        else if(!record.ConsumeRecoveryCodeHash(HashRecoveryCode(code)))return false;
        record.Disable();await db.SaveChangesAsync(ct);return true;
    }
    private long? FindStep(byte[] secret,string code,long current)
    {
        var skew=options.Value.AllowedClockSkewSteps;
        for(var delta=-skew;delta<=skew;delta++){var step=current+delta;if(step>=0&&Totp.Verify(secret,code,step))return step;}
        return null;
    }
    private static string HashRecoveryCode(string code)=>Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(code.Trim().ToUpperInvariant())));
}
